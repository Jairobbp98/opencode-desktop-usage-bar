const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")
const providers = require("./providers")
const { duration, color } = require("./limits")
const { localRepositories, serverGit } = require("./git")

const accounts = [
    { id:"codex", title:"Codex", icon:"openai", source:"Codex CLI" },
    { id:"claude", title:"Claude", icon:"anthropic", source:"Anthropic" },
    { id:"go", title:"Go", icon:"opencode-go", source:"OpenCode Go" }
]
const defaults = { visible:true, codex:true, claude:true, go:true, bars:true,
    remaining:false, resets:false, alerts:false, interval:5, threshold:90, afterReply:false }
const intervals = [1,5,10,15]
const providerAccounts = new Map([
    ["openai","codex"], ["openai-codex","codex"], ["anthropic","claude"], ["opencode-go","go"]
])

module.exports = plugin.defineWindow(ctx => {
    const theme = ctx.GetService("Theme")
    const popover = ctx.GetService("Popover")
    const system = ctx.GetService("System")
    const layout = ctx.GetService("Layout")
    const sessions = ctx.GetService("Sessions")
    const tabs = ctx.GetService("Tabs")
    const server = ctx.GetService("Server")
    const servers = ctx.GetService("Servers")
    const store = ctx.GetService("Store").Value("preferences", defaults)
    const read = providers(ctx)
    const changed = ctx.CreateSignal()
    const states = {}
    const runningTurns = new Map()
    let gitTarget, repositories = [], gitReading = false
    let prefs = {...defaults, ...store.Get()}
    const now = () => system.Now()
    const i18n = ctx.GetService("I18n")
    const t = (key,args={}) => i18n.T(key,args)
    const pct = n => i18n.Number(n/100,{style:"percent"})
    const percent = w => pct(prefs.remaining ? 100 - w.used : w.used)
    const units = () => t(prefs.remaining ? "remaining" : "used")
    const labelFor = w => typeof w.label === "number" ? duration(w.label,i18n) :
        ["Sonnet","Opus"].includes(w.label) ? `${w.label} · ${t("weekly")}` : t(w.label)
    const timeLeft = w => duration(Math.ceil((w.reset-now())/60000),i18n)
    const errorFor = (s,a) => s.error === "connect" ? `${t("connect")} · ${a.source}` : t("error")
    const text = (s, color="text-base", size=12) => ui.text(s, {color,size})
    const row = {align:"center",justify:"between",gap:8}
    const icon = (a, size=18) => ui.image({src:`icons/${a.icon}-${theme.IsDark() ? "dark" : "light"}.svg`, w:size, h:size},
        text(a.title[0]))

    const isLocal = key => key === "local" || servers.List().some(s => s.key === key && s.isLocal)

    async function update(a, reason="timer") {
        const id = a.id
        const prev = states[id]
        if (!prefs.visible || !prefs[id] || prev?.busy) return
        const cooldown = reason === "manual" ? 5000 : reason === "reply" ? 60000 : prefs.interval*60000
        if (prev && now()-prev.at < cooldown) return
        const next = states[id] = { ...prev, busy:true, at:now() }
        changed.Fire()
        try {
            const rows = await read[id]()
            if (states[id] !== next) return
            next.rows = rows
            next.error = null
            next.successAt = now()
            const peak = Math.max(...rows.map(w => w.used))
            if (prefs.alerts && peak >= prefs.threshold && !prev?.warned) {
                ctx.GetService("Toast").Show({title:`${a.title} · ${t("used")}: ${pct(peak)}`,
                    description:labelFor(rows.find(w => w.used === peak))})
            }
            next.warned = peak >= prefs.threshold
        } catch (err) {
            // Never echo a raw host error, HTTP body or process output in the UI.
            next.error = err?.message === "connect" ? "connect" : "error"
        } finally {
            next.busy = false
            next.at = now()
            changed.Fire()
        }
    }
    function refresh() {
        for (const a of accounts) task.spawn(() => update(a))
    }
    function tick() {
        refresh()
        if (prefs.resets || accounts.some(a => popover.IsOpen(a.id))) changed.Fire()
        task.delay(30, tick)
    }
    function gitLocation() {
        const session = sessions.Routed()
        if (session?.directory) return {serverId:session.serverId,directory:session.directory}
        const tab = tabs.List().find(tab => tab.active && tab.kind === "draft")
        return tab?.directory ? {serverId:tab.server,directory:tab.directory} : null
    }
    async function refreshGit() {
        const location = gitLocation()
        const target = location ? JSON.stringify(location) : null
        if (gitTarget !== target || !prefs.visible) {
            gitTarget = target
            repositories = []
            if (popover.IsOpen("git") || popover.IsOpen("git-details")) popover.Close()
            changed.Fire()
        }
        if (!target || !prefs.visible || gitReading) return
        gitReading = true
        try {
            const next = isLocal(location.serverId) ?
                await localRepositories(ctx.GetService("Process"), ctx.GetService("Workspace"), location.directory) :
                [await serverGit(server, location)].filter(Boolean)
            if (target === gitTarget && prefs.visible && JSON.stringify(next) !== JSON.stringify(repositories)) {
                repositories = next
                if (!next.length && (popover.IsOpen("git") || popover.IsOpen("git-details"))) popover.Close()
                changed.Fire()
            }
        } catch {
            // A missing Git executable or unavailable server must not affect quotas.
        } finally {
            gitReading = false
            if (target !== gitTarget) task.defer(refreshGit)
        }
    }
    function gitTick() {
        refreshGit()
        task.delay(10, gitTick)
    }
    sessions.RoutedChanged.Connect(() => task.defer(refreshGit))
    tabs.Changed.Connect(() => {
        const location = gitLocation()
        if (gitTarget !== (location ? JSON.stringify(location) : null)) task.defer(refreshGit)
    })
    ctx.FocusChanged.Connect(focused => { if (focused) task.defer(refreshGit) })

    server.OnEvent("session.step.started", {server:"*"}).Connect(event => {
        const {sessionID,model} = event.data ?? {}
        if (!prefs.visible || !prefs.afterReply || !sessionID || !isLocal(event.serverId)) return
        const key = JSON.stringify([event.serverId,sessionID])
        if (runningTurns.size >= 128) runningTurns.delete(runningTurns.keys().next().value)
        runningTurns.set(key, providerAccounts.get(model?.providerID))
    })
    server.OnEvent("session.execution.", {server:"*"}).Connect(event => {
        const key = JSON.stringify([event.serverId,event.data?.sessionID])
        const id = runningTurns.get(key)
        runningTurns.delete(key)
        if (!prefs.afterReply || event.type !== "session.execution.succeeded" || !id) return
        return update(accounts.find(a => a.id === id), "reply")
    })
    store.Changed.Connect(value => {
        prefs = {...defaults, ...value}
        if (!prefs.visible || !prefs.afterReply) runningTurns.clear()
        for (const a of accounts) {
            if (!prefs.visible || !prefs[a.id]) {
                delete states[a.id]
                if (popover.IsOpen(a.id)) popover.Close()
            }
        }
        changed.Fire()
        task.defer(refresh)
        task.defer(refreshGit)
    })
    theme.Changed.Connect(() => changed.Fire())
    i18n.Changed.Connect(() => changed.Fire())

    function track(w, width, h=4) {
        const pct = w ? (prefs.remaining ? 100-w.used : w.used) : 0
        return ui.row({w:width,h,fill:"border-strong",radius:h,clip:true},
            pct ? [ui.box({w:`${pct}%`,h,fill:color(w.used),radius:h})] : [])
    }
    function barButton(key, label, onPress, children, props={}) {
        return ui.row({key,role:"button",label,help:label,focusable:true,align:"center",
            gap:5,px:7,h:24,minW:24,radius:4,hover:"surface-hover",onPress,...props},children)
    }
    function toggle(id, key, align="center") {
        popover.Toggle({id,anchorKey:key,triggerKey:key,side:"top",align,gap:6})
    }
    function chip(a, width) {
        const state = states[a.id]
        const w = state?.rows?.[0]
        const key = `usage-${a.id}`
        const value = w ? percent(w) : state?.busy ? "…" : "—"
        const label = `${a.title} · ${w ? `${labelFor(w)} · ${units()}: ${value}` : state?.error ? errorFor(state,a) : t("loading")}`
        const children = [icon(a,13)]
        if (width >= 119) children.push(text(a.title,"text-weak"))
        if (prefs.bars && width >= 156) children.push(track(w,30,3))
        children.push(text(value,w ? "text-strong" : "text-weak"))
        if (prefs.resets && w?.reset && width >= 245)
            children.push(text(`↻ ${timeLeft(w)}`,"text-weak"))
        return barButton(key,label,() => toggle(a.id,key),children)
    }
    const gitBranch = repo => repo.branch || t("detached")
    const gitStatus = repo => t(repo.dirty == null ? "gitUnknown" : repo.dirty ? "gitDirty" : "gitClean")
    const gitCount = () => t("gitRepositories",{count:i18n.Number(repositories.length)})
    const gitPanelWidth = 310
    const gitAnchor = {anchorKey:"usage-git",triggerKey:"usage-git",side:"top",align:"start",gap:6}
    const gitIcon = (name,color="icon-weak",size=13) => ui.icon(`usage-${name}`,{size,color,shrink:false})
    const repoIcon = () => ui.row({w:28,h:28,shrink:false,align:"center",justify:"center",
        fill:"surface-hover",radius:6},[gitIcon("repository","text-strong",16)])

    function gitField(icon, value, selectable) {
        return ui.row({minW:0,align:selectable ? "start" : "center",gap:5},[
            gitIcon(icon),
            ui.text(value,{size:12,minW:0,shrink:true,selectable,wrap:selectable,
                noWrap:!selectable,truncate:!selectable,dir:"ltr"})
        ])
    }
    function gitStatusLine(repo) {
        const tint = repo.dirty == null ? "icon-weak" : repo.dirty ? "status-warning" : "status-success"
        return ui.row({minW:0,align:"center",gap:5},[
            gitIcon(repo.dirty === false ? "check" : "dot",tint),
            ui.text(gitStatus(repo),{size:12,color:"text-weak",minW:0,shrink:true,wrap:true})
        ])
    }

    ctx.AddSlot({id:"meters",at:"window.bottom",render(view,props) {
        // Quotas belong to the local installation, independently of the chat's server key.
        if (!prefs.visible) return null
        const active = accounts.filter(a => prefs[a.id])
        const width = props.width || 600
        const [repo] = repositories
        const multi = repositories.length > 1
        const gitMaxWidth = !multi && repo?.commitSubject ? Math.min(340, Math.max(220, width - 64 - active.length * 156)) : 220
        const gitWidth = repo ? Math.min(gitMaxWidth, Math.max(30, width - 64 - active.length * 63), width * 0.42) : 0
        const available = (width - gitWidth - 64) / Math.max(1, active.length)
        const gitLabel = multi ? gitCount() : repo ? gitBranch(repo) : ""
        const gitHelp = multi ? gitLabel : [gitLabel, repo?.dirty && gitStatus(repo), repo?.commit, repo?.commitSubject]
            .filter(Boolean).join(" · ")
        const showCommit = !multi && repo?.commit && gitWidth >= 135
        const git = repo ? [barButton("usage-git",`Git · ${gitHelp}`,() => {
            if (popover.IsOpen("git-details")) popover.Close()
            else popover.Toggle({id:"git",...gitAnchor})
        },[
            gitIcon(multi ? "repository" : "branch"),
            ...(gitWidth >= 68 || (multi && gitWidth >= 42) ? [ui.text(
                gitWidth >= 110 || !multi ? gitLabel : i18n.Number(repositories.length),
                {size:12,noWrap:true,truncate:true,shrink:true,minW:0,dir:multi ? undefined : "ltr"})] : []),
            ...(multi && gitWidth >= 110 ? [gitIcon("chevron","icon-weak",11)] : []),
            ...(!multi && repo.dirty ? [gitIcon("dot","status-warning",9)] : []),
            ...(showCommit ? [
                ui.box({w:1,h:10,fill:"border-strong",shrink:false}),
                ui.text(repo.commit,{size:11,color:"text-weak",noWrap:true,shrink:false,dir:"ltr"}),
                ...(repo.commitSubject && gitWidth >= 182 ? [
                    ui.text(repo.commitSubject,{size:12,color:"text-weak",noWrap:true,truncate:true,
                        minW:0,maxW:gitWidth-145,shrink:true})
                ] : [])
            ] : [])
        ],{maxW:gitWidth,shrink:true})] : []
        return ui.row({w:"full",h:24,justify:"between",align:"center",px:5,gap:4},[
            ui.row({align:"center",minW:0,shrink:true},git),
            ui.row({align:"center",gap:width < 300 ? 0 : 4},[
                ...active.map(a => chip(a,available)),
                barButton("usage-settings",t("preferences"),() => layout.OpenSettings("preferences"),[
                    ui.icon("usage-settings",{size:14,color:"icon-weak"})
                ],{px:4})
            ])
        ])
    }})
    function gitPanel(gap, children) {
        // Some themes supply translucent surfaces; keep editor text from showing through.
        const fill = `${theme.Resolve("surface-1").slice(0,7)}FF`
        return ui.col({maxW:gitPanelWidth,pad:12,gap,fill,radius:8},children)
    }
    function gitDetails(repo, back) {
        return gitPanel(8,[
            ...(back ? [ui.button({key:"git-back",text:t("gitBack"),size:"small",variant:"ghost",
                onPress:() => popover.Open({id:"git",...gitAnchor})})] : []),
            ...(repo ? [
                ui.row({align:"center",gap:8},[repoIcon(),text(repo.name,"text-strong",14)]),
                gitField("branch",gitBranch(repo),true),
                ...(repo.commit ? [ui.col({minW:0,gap:3},[
                    text(`${t("gitLastCommit")} · ${repo.commit}`,"text-weak"),
                    ...(repo.commitSubject ? [ui.text(repo.commitSubject,{size:12,minW:0,wrap:true,selectable:true})] : [])
                ])] : []),
                ...(repo.remote ? [gitField("link",repo.remote,true)] : []),
                gitStatusLine(repo)
            ] : [text(t("gitUnknown"),"text-weak")])
        ])
    }
    ctx.AddPopover({id:"git",width:gitPanelWidth,render() {
        if (repositories.length < 2) return repositories[0] ? gitDetails(repositories[0],false) : null
        return gitPanel(6,[
            ui.row({align:"center",gap:8},[gitIcon("repository","text-strong",16),text(gitCount(),"text-strong",14)]),
            ui.col({maxH:300,scrollY:true,gap:3},repositories.map(repo =>
                ui.row({key:`git-repo-${repo.name}`,role:"button",focusable:true,radius:4,pad:6,
                    hover:"surface-hover",align:"center",gap:8,label:`${repo.name} · ${gitBranch(repo)} · ${gitStatus(repo)}`,
                    onPress:() => popover.Open({id:"git-details",...gitAnchor,data:{name:repo.name}})},[
                    repoIcon(),
                    ui.col({minW:0,shrink:true,gap:3},[
                        ui.text(repo.name,{size:13,color:"text-strong",noWrap:true,truncate:true}),
                        gitField("branch",gitBranch(repo),false),
                        gitStatusLine(repo)
                    ])
                ])
            ))
        ])
    }})
    ctx.AddPopover({id:"git-details",width:gitPanelWidth,render(_view,props) {
        return gitDetails(repositories.find(repo => repo.name === props.data?.name),true)
    }})

    for (const a of accounts) {
        ctx.AddPopover({id:a.id,width:278,render() {
            const s = states[a.id]
            const children = [ui.row(row,[
                ui.row({align:"center",gap:6},[icon(a),text(a.source,"text-strong",14)]),
                text(units(),"text-weak")
            ])]
            for (const w of s?.rows || []) {
                children.push(ui.col({gap:6},[
                    ui.row(row,[text(labelFor(w)),text(percent(w),"text-strong")]),
                    track(w,"full",5), ...(w.reset ? [text(t("countdown",{duration:timeLeft(w)}),"text-weak")] : [])
                ]))
            }
            if (s?.error) children.push(text(errorFor(s,a),"text-weak"))
            const stamp = s?.successAt == null ? "—" : i18n.Date(s.successAt,"time")
            const action = t(s?.busy ? "loading" : s?.error ? "retry" : "update")
            children.push(ui.row(row,[text(`${t("lastUpdated")}: ${stamp}`,"text-weak"),ui.iconButton({
                key:`refresh-${a.id}`,icon:"usage-refresh",label:action,help:action,
                variant:"ghost",size:"small",disabled:!!s?.busy,onPress:() => update(a,"manual")})]))
            return ui.col({pad:12,gap:14},children)
        }})
    }

    ctx.AddSettingsPage({id:"preferences",title:"Usage Bar",icon:"usage-settings",
        render() {
            const current = {...defaults,...store.Get()}
            function save(key,value) {
                const next = {...defaults,...store.Get(),[key]:value}
                prefs = next
                store.Set(next)
            }
            function setting(key,label) {
                return ui.row({...row,minH:36},[text(label,"text-base",13),
                    ui.switch({key,label,checked:current[key],onChange:e => save(key,e.checked)})])
            }
            function choices(key,label,options,format) {
                return ui.col({gap:5,py:5},[
                    text(`${label} · ${format(current[key])}`,"text-base",13),
                    ui.row({gap:4},options.map(value => ui.button({
                        key:`${key}-${value}`,text:format(value),size:"small",pressed:current[key] === value,
                        variant:current[key] === value ? "primary" : "outline",
                        onPress:() => save(key,value)
                    })))
                ])
            }
            return ui.col({gap:6},[
                setting("visible",`${t("show")} · Usage Bar`),
                ...accounts.map(a => setting(a.id,a.source)),
                setting("bars",t("bars")),
                setting("remaining",`${t("remaining")} · %`),
                setting("resets",t("reset")),
                choices("interval",t("refreshEvery"),intervals,n => duration(n,i18n)),
                setting("afterReply",t("afterReply")),
                setting("alerts",t("alerts")),
                choices("threshold",t("threshold"),[80,90,95,100],pct)
            ])
        }})
    task.defer(tick)
    task.defer(gitTick)
})
