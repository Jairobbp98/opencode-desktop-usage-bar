const test = require("node:test")
const assert = require("node:assert/strict")
const limits = require("./gui/tools/usage-bottom-bar/limits")
const providers = require("./gui/tools/usage-bottom-bar/providers")
const {localGit,localRepositories,serverGit} = require("./gui/tools/usage-bottom-bar/git")

test("Codex: ventanas de 5 horas y semana, segundos a milisegundos",()=>{
    const rows = limits.codex({rateLimits:{primary:{usedPercent:11,resetsAt:1800000000,windowDurationMins:300},
        secondary:{usedPercent:83,windowDurationMins:10080}}})
    assert.deepEqual(rows.map(r=>r.label),["five","weekly"])
    assert.equal(rows[0].reset,1800000000000)
})
test("Claude: omite datos nulos, distingue cero y fecha ISO",()=>{
    const rows = limits.claude({five_hour:{utilization:null},seven_day:{utilization:0,resets_at:"2030-01-01T00:00:00Z"}})
    assert.deepEqual(rows,[{label:"weekly",used:0,reset:1893456000000}])
})
test("Go: sin cuota no se presenta como 0%",()=>{
    assert.throws(()=>limits.go({}))
    assert.equal(limits.go({go:{rolling:{percent:0},weekly:{percent:4},monthly:{percent:6}}}).length,3)
})
test("Indicadores semánticos y reinicios",()=>{
    assert.deepEqual([0,60,80,95].map(limits.color),["status-success","status-warning","status-danger","status-danger-strong"])
    const intl = {T:(k,args)=>[k,args],Number:String}
    assert.deepEqual(limits.duration(61,intl),["hours",{hours:"1",minutes:"1",days:"0"}])
    assert.equal(limits.duration(-1,intl)[0],"now")
})
test("Claude desconectado: sin consulta de credenciales ni tráfico externo",async()=>{
    const paths=[]
    const api=providers({GetService:()=>({RequestAsync:async(_,path)=>{
        paths.push(path)
        return {ok:true,json:{data:[{id:"anthropic",connections:[]}]}}
    }})})
    await assert.rejects(api.claude(),/connect/)
    assert.deepEqual(paths,["local:/api/integration"])
})
test("Todos los catálogos conservan las claves base y las variables; las nuevas admiten inglés de reserva",()=>{
    const fs = require("node:fs")
    const files = fs.readdirSync(`${__dirname}/gui/locales`)
    const en = require("./gui/locales/en.json")
    const baseKeys = Object.keys(require("./gui/locales/ja.json"))
    assert.equal(files.length,63)
    for(const file of files){
        const locale=require(`./gui/locales/${file}`)
        for (const key of baseKeys)
            assert.ok(Object.hasOwn(locale,key),`${file} ${key}`)
        for(const k in locale){
            assert.ok(Object.hasOwn(en,k),`${file} ${k}`)
            const vars = str => (str.match(/\{\{\w+\}\}/g)||[]).sort()
            assert.deepEqual(vars(locale[k]),vars(en[k]),`${file} ${k}`)
        }
    }
})
function codexProcess(account) {
    let output, stopped=false
    const child={Output:{Connect:fn=>output=fn},Kill:()=>stopped=true,
        Write(msg){
            if (msg.includes("account/read")) {
                assert.match(msg,/"refreshToken":false/)
                output("stdout",JSON.stringify({id:2,result:{account}})+"\n")
                return
            }
            assert.equal(account?.type,"chatgpt")
            assert.notEqual(account.planType,"free")
            assert.match(msg,/account\/rateLimits\/read/)
            output("stdout",'{"id":3,"result":')
            output("stdout",'{"rateLimits":{"primary":{"usedPercent":21}}}}\n')
        },
        async WaitAsync(){output("stdout",'{"id":1,"result":{}}\n');return {}}}
    return {Spawn:()=>child,stopped:()=>stopped}
}

test("Codex: confirma el plan activo, procesa salida dividida y termina el proceso",async()=>{
    const process=codexProcess({type:"chatgpt",planType:"plus"})
    const api=providers({GetService:()=>process})
    assert.equal((await api.codex())[0].used,21)
    assert.ok(process.stopped())
})

test("Codex no consulta cuotas sin una suscripción",async()=>{
    for (const account of [null,{type:"apiKey"},{type:"chatgpt",planType:"free"}]) {
        const process=codexProcess(account)
        await assert.rejects(providers({GetService:()=>process}).codex(),/connect/)
        assert.ok(process.stopped())
    }
})

function testWindow({preferences={},session=null,process,workspace,request,http}={}) {
    const signal={Connect(){},Fire(){}}
    const withListener=()=>({
        Connect(fn){this.listener=fn},
        Fire(value){return this.listener?.(value)}
    })
    const state={lang:"es",dark:true,time:0,calls:0}
    const events={}
    const storeChanged=withListener()
    const routedChanged=withListener()
    const pending=[], panels={}, timers=new Map()
    const slots=[]
    const services={
        I18n:{
            Changed:signal,Number:(v,opt)=>opt ? `${Math.round(v*100)}%` : String(v),Date:()=>"16:20",
            T:(k,args={})=>(require(`./gui/locales/${state.lang}.json`)[k] ?? require("./gui/locales/en.json")[k])
                .replace(/\{\{(\w+)\}\}/g,(_,key)=>args[key])
        },
        Server:{
            OnEvent(prefix){return events[prefix]=withListener()},
            async RequestAsync(...args){
                state.calls++
                return request ? request(...args) : {ok:true,json:{data:{go:{weekly:{percent:41,resetsAt:7200000}}}}}
            }
        },
        Sessions:{Routed:()=>session,Changed:signal,RoutedChanged:routedChanged},
        Tabs:{List:()=>[],Changed:signal},
        Servers:{List:()=>[]},Process:process,Workspace:workspace,Http:http,
        Store:{Value:()=>({Get:()=>state.saved ?? {codex:false,claude:false,...preferences},Changed:storeChanged,
            Set(value){state.saved=value;storeChanged.Fire(value)}})},
        System:{Now:()=>state.time},Theme:{IsDark:()=>state.dark,Changed:signal,
            Resolve:()=>state.dark ? "#24242ACC" : "#F6F6F9CC"},
        Popover:{IsOpen:id=>state.popover?.id === id,Open:spec=>state.popover=spec,
            Toggle:spec=>state.popover=state.popover?.id === spec.id ? null : spec,
            Close:()=>state.popover=null},
        Layout:{OpenSettings:id=>state.opened=id}
    }
    const ui = new Proxy({}, {get:(_,type)=>(...args)=>({type,args})})
    let page
    const module={exports:{}}
    const load = name => name==="@opencode/plugin" ? {defineWindow:fn=>fn} :
        name==="@opencode/ui" ? ui : require("./gui/"+name.slice(2))
    const task={defer:fn=>fn(),spawn:fn=>pending.push(fn()),delay(seconds,fn){
        assert.ok(!timers.has(seconds),`duplicate timer for ${seconds}s`)
        timers.set(seconds,fn)
        return {cancel:()=>timers.delete(seconds)}
    }}
    const source=require("node:fs").readFileSync(`${__dirname}/gui/init.js`,"utf8")
    Function("module","require","task",source)(module,load,task)
    const editor={Changed:withListener(),Text:()=>state.text ?? "",
        SetText(text){state.text=text;this.Changed.Fire(text)}}
    state.editor=editor
    module.exports({GetService:key=>services[key], CreateSignal:()=>signal,FocusChanged:signal,CreateEditor:()=>editor,
        AddSlot:s=>slots.push(s),AddSettingsPage:s=>page=s,AddPopover:p=>panels[p.id]=p})
    return {state,events,panels,page,bar:(width=600)=>slots[0].render({},{width,server:"workspace-server"}),
        pending,runTimer(seconds){
            const fn=timers.get(seconds)
            timers.delete(seconds)
            return fn?.()
        },route(next){session=next;return routedChanged.Fire(next)}}
}

function control(node, key) {
    if (Array.isArray(node)) return node.map(child=>control(child,key)).find(Boolean)
    if (node?.args?.[0]?.key === key) return node.args[0]
    return node?.args && control(node.args,key)
}

test("Settings preserve old preferences and hide dependent options",()=>{
    const {page,state}=testWindow({preferences:{threshold:95,remaining:true,interval:15}})
    const get=key=>control(page.render(),key)
    assert.equal(get("remaining").value,"true")
    assert.ok(!get("threshold"))
    get("alerts").onChange({checked:true})
    assert.equal(get("threshold").value,"95")
    get("remaining").onChange({value:"false"})
    assert.equal(state.saved.remaining,false)
    get("visible").onChange({checked:false})
    assert.ok(!get("interval"))
    assert.ok(get("behavior"))
    get("visible").onChange({checked:true})
    assert.equal(get("interval").value,"15")
})

test("Behavior safely creates, preserves and reloads local instructions",async t=>{
    const fs=require("node:fs")
    const path=require("node:path")
    const {spawnSync}=require("node:child_process")
    const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"usage-tools-"))
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
    const file=path.join(dir,"opencode","AGENTS.md")
    let calls=0
    const service={async RunAsync({program,args,stdin}){
        calls++
        assert.equal(program,"node")
        assert.ok(!args.join("").includes("private draft"))
        const result=spawnSync(process.execPath,args,{
            input:stdin,encoding:"utf8",env:{...process.env,XDG_CONFIG_HOME:dir,HOME:dir,USERPROFILE:dir}
        })
        return {ok:result.status===0,stdout:result.stdout}
    }}
    const {state,page,pending,runTimer}=testWindow({process:service})
    const get=key=>control(page.render(),key)
    const click=async key=>{get(key).onPress();await Promise.all(pending)}
    const autosave=async()=>{runTimer(0.75);await Promise.all(pending)}
    assert.equal(calls,0)
    await click("behavior")
    assert.ok(!fs.existsSync(file))
    assert.equal(get("save"),undefined)
    state.editor.SetText("discard this pending edit")
    await click("reload")
    await autosave()
    assert.equal(calls,1)
    await click("confirm")
    assert.equal(state.text,"")
    assert.ok(!fs.existsSync(file))
    const draft="private draft ${test} `hello` 😺\n"
    state.editor.SetText("private")
    state.editor.SetText(draft)
    await click("usage-bottom-bar")
    assert.equal(calls,2)
    await autosave()
    assert.equal(calls,3)
    await click("behavior")
    assert.equal(state.text,draft)
    assert.equal(fs.readFileSync(file,"utf8"),draft)
    state.editor.SetText("changed")
    const other="\uFEFF# External\r\n"
    fs.writeFileSync(file,other)
    await autosave()
    assert.equal(fs.readFileSync(file,"utf8"),other)
    assert.equal(state.text,"changed")
    state.editor.SetText("changed again")
    await autosave()
    assert.equal(fs.readFileSync(file,"utf8"),other)
    await click("reload")
    await click("cancel")
    assert.equal(state.text,"changed again")
    await click("reload")
    await click("confirm")
    assert.equal(state.text,"# External\n")
    state.editor.SetText("# New\n")
    await autosave()
    assert.equal(fs.readFileSync(file,"utf8"),"\uFEFF# New\r\n")
    fs.writeFileSync(file,Buffer.from([0xff]))
    await click("reload")
    assert.match(JSON.stringify(page.render()),/No se pudo leer/)
    assert.deepEqual(fs.readFileSync(file),Buffer.from([0xff]))
})

test("Behavior keeps failed saves editable without disclosing host errors",async()=>{
    let fail=false
    const {state,page,pending,runTimer}=testWindow({process:{async RunAsync({stdin}){
        if (fail) throw Error("private host error")
        const {content="before"}=JSON.parse(stdin)
        return {ok:true,stdout:JSON.stringify({content})}
    }}})
    const get=key=>control(page.render(),key)
    get("behavior").onPress()
    await Promise.all(pending)
    fail=true
    state.editor.SetText("after")
    runTimer(0.75)
    await Promise.all(pending)
    assert.equal(state.text,"after")
    assert.equal(get("retry-save").disabled,false)
    assert.doesNotMatch(JSON.stringify(page.render()),/private host error/)
    fail=false
    get("retry-save").onPress()
    await Promise.all(pending)
    assert.match(JSON.stringify(page.render()),/Guardado/)
})

test("Behavior autosaves the latest edit after a slow write without overlapping writes",async()=>{
    const writes=[]
    const {state,page,pending,runTimer}=testWindow({process:{async RunAsync({stdin}){
        const request=JSON.parse(stdin)
        if (request.action === "read") return {ok:true,stdout:'{"content":"before"}'}
        return new Promise(resolve=>writes.push({
            request,finish:()=>resolve({ok:true,stdout:JSON.stringify({content:request.content})})
        }))
    }}})
    control(page.render(),"behavior").onPress()
    await Promise.all(pending)
    state.editor.SetText("first")
    runTimer(0.75)
    const firstSave=pending.at(-1)
    assert.equal(control(page.render(),"instructions").readOnly,false)
    state.editor.SetText("intermediate")
    const latest="x".repeat(255 * 1024)
    state.editor.SetText(latest)
    runTimer(0.75)
    assert.equal(writes.length,1)
    writes[0].finish()
    await firstSave
    assert.equal(writes.length,2)
    assert.equal(writes[1].request.expected,"first")
    assert.equal(writes[1].request.content,latest)
    writes[1].finish()
    await pending.at(-1)
    assert.equal(state.text,latest)
    assert.match(JSON.stringify(page.render()),/Guardado/)
})

test("La misma ventana cambia idioma y tema sin volver a pedir las cuotas",async()=>{
    const {state,bar,panels,page,pending}=testWindow()
    await Promise.all(pending)
    const draw=()=>JSON.stringify([bar(),panels.go.render(),page.render()])
    assert.match(draw(),/Semanal/)
    assert.match(draw(),/go-dark.svg/)
    assert.match(draw(),/41%/)
    state.lang="ja";state.dark=false
    assert.match(draw(),/週間/)
    assert.match(draw(),/go-light.svg/)
    assert.equal(state.calls,1)
})

test("Las tarjetas de los tres proveedores son opacas y tienen borde en ambos temas",async()=>{
    const {state,panels,pending}=testWindow({
        preferences:{codex:true,claude:true},
        process:codexProcess({type:"chatgpt",planType:"plus"}),
        http:{FetchAsync:async()=>({ok:true,json:{five_hour:{utilization:14}}})},
        request:async(_,path)=>({ok:true,json:{data:{
            "local:/api/integration":[{id:"anthropic",connections:[{}]}],
            "local:/api/credential":[{active:true,integrationID:"anthropic",value:{access:"fixture"}}],
            "local:/api/experimental/usage/limits":{go:{rolling:{percent:0}}}
        }[path]}})
    })
    await Promise.all(pending)
    for (const [dark,fill] of [[true,"#24242AFF"],[false,"#F6F6F9FF"]]) {
        state.dark=dark
        for (const id of ["codex","claude","go"]) {
            const props=panels[id].render().args[0]
            assert.equal(props.fill,fill)
            assert.equal(props.opacity,undefined)
            assert.equal(props.border,"border-strong")
        }
    }
})

test("La barra oculta proveedores sin cuota confirmada y conserva la última lectura ante errores temporales",async()=>{
    let go={rolling:{percent:0}}
    let unavailable=false
    const {state,bar,panels,pending,runTimer}=testWindow({
        preferences:{codex:true,claude:true},
        process:codexProcess({type:"apiKey"}),
        request:async(_,path)=>path === "local:/api/integration" ? {ok:true,json:{data:[]}} :
            {ok:!unavailable,json:{data:{go}}}
    })
    await Promise.all(pending)
    assert.equal(control(bar(),"usage-claude"),undefined)
    assert.equal(control(bar(),"usage-codex"),undefined)
    assert.match(control(bar(),"usage-go").label,/0%/)
    control(bar(),"usage-go").onPress()
    unavailable=true
    await control(panels.go.render(),"refresh-go").onPress()
    assert.match(control(bar(),"usage-go").label,/0%/)
    assert.equal(state.popover.id,"go")
    runTimer(0.65)

    state.time=5000
    unavailable=false
    go=undefined
    await control(panels.go.render(),"refresh-go").onPress()
    assert.equal(control(bar(),"usage-go"),undefined)
    assert.equal(panels.go.render(),null)
    assert.equal(state.popover,null)

    runTimer(0.65)
    state.time+=300000
    go={rolling:{percent:12}}
    runTimer(30)
    await Promise.all(pending)
    assert.match(control(bar(),"usage-go").label,/12%/)
})

test("El engranaje guarda el intervalo y la recarga manual gira aunque la consulta sea rápida",async()=>{
    const {state,bar,panels,page,pending,runTimer}=testWindow()
    await Promise.all(pending)
    control(bar(),"usage-settings").onPress()
    assert.equal(state.opened,page.id)
    assert.deepEqual(control(page.render(),"interval").options.map(o=>o.value),["1","5","10","15"])
    control(page.render(),"interval").onChange({value:"10"})
    assert.equal(state.saved.interval,10)
    assert.equal(control(page.render(),"interval").value,"10")
    const refresh=()=>control(panels.go.render(),"refresh-go")
    assert.equal(refresh().icon,"usage-refresh")
    assert.equal(refresh().label,"Actualizar")
    await refresh().onPress()
    assert.equal(refresh().icon,"usage-refresh-spinning")
    assert.equal(refresh().disabled,true)
    assert.equal(state.calls,2)
    runTimer(0.65)
    assert.equal(refresh().icon,"usage-refresh")
    assert.equal(refresh().disabled,false)
})

test("Solo un turno local exitoso del proveedor habilitado refresca la cuota, con espera de 60 s",async()=>{
    const {state,events,pending}=testWindow({preferences:{afterReply:true}})
    await Promise.all(pending)
    const start=(providerID,serverId="local")=>events["session.step.started"].Fire({
        type:"session.step.started",serverId,data:{sessionID:"chat",model:{providerID}}
    })
    const end=(result="succeeded",serverId="local")=>events["session.execution."].Fire({
        type:`session.execution.${result}`,serverId,data:{sessionID:"chat"}
    })
    state.time=60000
    start("opencode-go")
    assert.equal(state.calls,1)
    await end("failed")
    await end()
    start("opencode-go","remote")
    await end("succeeded","remote")
    start("anthropic")
    await end()
    assert.equal(state.calls,1)
    start("opencode-go")
    await end()
    assert.equal(state.calls,2)
    start("opencode-go")
    await end()
    assert.equal(state.calls,2)
})

test("Git interpreta estado, detecta el remoto de la rama y omite credenciales",async()=>{
    const oid="abc0123456".repeat(4)
    const response = {
        "rev-parse":"E:/Dev/repo\n",
        status:`# branch.oid ${oid}\0# branch.head feature/pagos\0# branch.upstream upstream/feature/pagos\0? nuevo.txt\0`,
        config:"remote.origin.url git@github.com:org/repo.git\nremote.upstream.url https://token@github.com/org/repo.git?secret=abc\n",
        log:"Corrige el fondo del panel Git\r\n"
    }
    const process={async RunAsync({args}) {
        if (args[3] === "log") assert.deepEqual(args.slice(-2),[oid,"--"])
        return {ok:true,stdout:response[args[3]]}
    }}
    const info=await localGit(process,"E:/Dev/repo")
    assert.deepEqual(info,{name:"repo",branch:"feature/pagos",commit:"abc01234",commitSubject:"Corrige el fondo del panel Git",dirty:true,
        remote:"upstream · https://github.com/org/repo.git"})
    assert.equal(await localGit({RunAsync:async()=>({ok:false})},"E:/Dev/test"),null)
})

test("Git adapta el último commit al ancho y conserva el título completo en el panel",async()=>{
    let branch="main", oid="a".repeat(40), subject="Primer commit"
    const location={serverId:"local",directory:"E:/Dev/repo"}
    const process={async RunAsync({args}) {
        const output={
            "rev-parse":`${location.directory}\n`,
            status:`# branch.oid ${oid}\0# branch.head ${branch}\0`,
            config:"",
            log:subject
        }
        if (args[3] === "log") assert.notEqual(oid,"(initial)")
        return {ok:output[args[3]] != null,stdout:output[args[3]]}
    }}
    const window=testWindow({process})
    await window.route(location)
    const visible = width => JSON.stringify(window.bar(width).args[1][0].args[1][0].args[1])
    assert.match(visible(600),/aaaaaaaa.*Primer commit/)
    assert.match(visible(380),/aaaaaaaa/)
    assert.doesNotMatch(visible(380),/Primer commit/)
    assert.doesNotMatch(visible(260),/aaaaaaaa|Primer commit/)

    oid="b".repeat(40)
    subject="Nuevo commit"
    await window.route(location)
    assert.match(visible(600),/bbbbbbbb.*Nuevo commit/)
    branch="feature"
    oid="c".repeat(64)
    subject="Título de otra rama"
    await window.route(location)
    assert.match(visible(600),/feature.*cccccccc.*Título de otra rama/)
    assert.match(JSON.stringify(window.panels.git.render()),/Último commit · cccccccc.*Título de otra rama/)

    subject=undefined
    await window.route(location)
    assert.match(visible(600),/feature.*cccccccc/)
    assert.doesNotMatch(visible(600),/Título de otra rama/)
    oid="(initial)"
    await window.route(location)
    assert.match(visible(600),/feature/)
    assert.doesNotMatch(JSON.stringify(window.panels.git.render()),/Último commit|\(initial/)
})

test("Git remoto consulta la ubicación de la sesión y no usa procesos locales",async()=>{
    const paths=[]
    const info=await serverGit({EncodeUri:encodeURIComponent,async RequestAsync(method,path,body,options){
        paths.push(path)
        assert.equal(options.server,"remote")
        return {ok:true,json:{data:paths.length===1 ? {provider:"git",branch:{current:"main"}} : []}}
    }},{serverId:"remote",directory:"/dev/some repo"})
    assert.deepEqual(paths,["/api/vcs?location%5Bdirectory%5D=%2Fdev%2Fsome%20repo",
        "/api/vcs/status?location%5Bdirectory%5D=%2Fdev%2Fsome%20repo"])
    assert.deepEqual(info,{name:"some repo",branch:"main",dirty:false})
})

test("Una carpeta contenedora agrupa solo repositorios de primer nivel",async()=>{
    const directory="E:/Dev/proyecto"
    const names=["api","docs","jobs","web"]
    const roots=new Map(names.map(name=>[`${directory}/${name}`,name]))
    const nested=`${directory}/api/otro`
    roots.set(nested,"otro")
    const operations=[]
    const process={async RunAsync({cwd,args}) {
        operations.push(cwd)
        const name=roots.get(cwd)
        if (!name) return {ok:false}
        const output={
            "rev-parse":`${cwd}\n`,
            status:`# branch.oid ${name === "web" ? "d".repeat(40) : "(initial)"}\0# branch.head ${name}-main\0${name === "api" ? "? nuevo.txt\0" : ""}`,
            config:`remote.origin.url https://example.test/${name}.git`,
            log:`Último cambio de ${name}`
        }
        return {ok:true,stdout:output[args[3]]}
    }}
    const workspace={
        async ListDirAsync(path) {
            assert.equal(path,directory)
            return [...names.map(name=>({name,isDir:true})),{name:"README.md",isDir:false}]
        },
        async StatAsync(path) {
            assert.match(path,/\/proyecto\/[^/]+\/\.git$/)
            return {exists:roots.has(path.slice(0,-5)),isDir:!path.includes("/web/")}
        }
    }
    const window=testWindow({process,workspace})
    await window.route({serverId:"local",directory})
    const git=control(window.bar(),"usage-git")
    assert.equal(git.label,"Git · 4 repos")
    assert.doesNotMatch(JSON.stringify(window.bar()),/api-main|web-main/)
    git.onPress()
    assert.equal(window.state.popover.id,"git")
    const panel=window.panels.git.render()
    assert.equal(panel.args[0].fill,"#24242AFF")
    assert.equal(panel.args[0].opacity,undefined)
    assert.match(control(panel,"git-repo-api").label,/api-main.*Cambios sin confirmar/)
    assert.match(control(panel,"git-repo-web").label,/web-main.*Sin cambios pendientes/)
    control(panel,"git-repo-web").onPress()
    const details=window.panels["git-details"].render({},window.state.popover)
    assert.equal(details.args[0].fill,panel.args[0].fill)
    assert.equal(details.args[0].opacity,undefined)
    assert.equal(details.args[0].maxW,window.panels["git-details"].width)
    assert.match(JSON.stringify(details),/https:\/\/example\.test\/web\.git/)
    assert.match(JSON.stringify(details),/Último commit · dddddddd.*Último cambio de web/)
    window.state.dark=false
    assert.equal(window.panels.git.render().args[0].fill,"#F6F6F9FF")
    assert.equal(window.panels["git-details"].render({},window.state.popover).args[0].fill,"#F6F6F9FF")
    control(details,"git-back").onPress()
    assert.equal(window.state.popover.id,"git")
    assert.ok(!operations.includes(nested))

    const api=`${directory}/api`
    assert.deepEqual((await localRepositories(process,workspace,api)).map(repo=>repo.name),["api"])
    roots.delete(`${directory}/docs`)
    roots.delete(`${directory}/jobs`)
    roots.delete(`${directory}/web`)
    await window.route({serverId:"local",directory})
    assert.equal(control(window.bar(),"usage-git").label,"Git · api-main · Cambios sin confirmar")
    assert.equal(window.panels.git.render().args[0].fill,"#F6F6F9FF")
    roots.delete(api)
    await window.route({serverId:"local",directory})
    assert.equal(control(window.bar(),"usage-git"),undefined)
    assert.equal(window.state.popover,null)
})
