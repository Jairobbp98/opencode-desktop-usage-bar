const test = require("node:test")
const assert = require("node:assert/strict")
const limits = require("./gui/limits")
const providers = require("./gui/providers")
const {localGit,localRepositories,serverGit} = require("./gui/git")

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
        Write(msg) {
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
    return {Spawn:()=>child, stopped:()=>stopped}
}

test("Codex: consulta la cuota del plan activo, procesa salida dividida y termina el proceso",async()=>{
    const process=codexProcess({type:"chatgpt",planType:"plus"})
    const api=providers({GetService:()=>process})
    assert.equal((await api.codex())[0].used,21)
    assert.equal(process.stopped(),true)
})

test("Codex no consulta cuotas sin una suscripción",async()=>{
    for (const account of [null,{type:"apiKey"},{type:"chatgpt",planType:"free"}]) {
        const process=codexProcess(account)
        await assert.rejects(providers({GetService:()=>process}).codex(),/connect/)
        assert.equal(process.stopped(),true)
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
    const task={defer:fn=>fn(),spawn:fn=>pending.push(fn()),delay:(seconds,fn)=>timers.set(seconds,fn)}
    const source=require("node:fs").readFileSync(`${__dirname}/gui/init.js`,"utf8")
    Function("module","require","task",source)(module,load,task)
    module.exports({GetService:key=>services[key], CreateSignal:()=>signal,FocusChanged:signal,
        AddSlot:s=>slots.push(s),AddSettingsPage:s=>page=s,AddPopover:p=>panels[p.id]=p})
    return {state,events,panels,page,bar:()=>slots[0].render({},{width:600,server:"workspace-server"}),
        pending,runTimer:seconds=>timers.get(seconds)(),
        route(next){session=next;return routedChanged.Fire(next)}}
}

function control(node, key) {
    if (Array.isArray(node)) return node.map(child=>control(child,key)).find(Boolean)
    if (node?.args?.[0]?.key === key) return node.args[0]
    return node?.args && control(node.args,key)
}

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

test("Las tres tarjetas de cuota tienen el mismo fondo opaco en ambos temas",async()=>{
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
            assert.equal(props.maxW,panels[id].width)
            assert.equal(props.opacity,undefined)
            assert.equal(props.border,"border-strong")
        }
    }
})

test("La barra oculta las cuentas sin cuota confirmada y recupera Go al reconectar",async()=>{
    let go={rolling:{percent:0}}
    let unavailable=false
    const {state,bar,pending,panels,runTimer}=testWindow({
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

    state.time=5000
    unavailable=true
    await control(panels.go.render(),"refresh-go").onPress()
    assert.match(control(bar(),"usage-go").label,/0%/)
    assert.equal(state.popover.id,"go")
    runTimer(0.65)

    state.time=10000
    unavailable=false
    go=undefined
    await control(panels.go.render(),"refresh-go").onPress()
    assert.equal(control(bar(),"usage-go"),undefined)
    assert.equal(panels.go.render(),null)
    assert.equal(state.popover,null)
    assert.ok(control(bar(),"usage-settings"))

    runTimer(0.65)
    state.time+=300000
    go={rolling:{percent:12}}
    runTimer(30)
    await Promise.all(pending)
    assert.match(control(bar(),"usage-go").label,/12%/)
})

test("El engranaje guarda el intervalo y la flecha gira incluso tras una consulta rápida",async()=>{
    const {state,bar,panels,page,pending,runTimer}=testWindow()
    await Promise.all(pending)
    control(bar(),"usage-settings").onPress()
    assert.equal(state.opened,"preferences")
    for (const value of [1,5,10,15]) assert.ok(control(page.render(),`interval-${value}`))
    control(page.render(),"interval-10").onPress()
    assert.equal(state.saved.interval,10)
    assert.equal(control(page.render(),"interval-10").pressed,true)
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
    const response = {
        "rev-parse":"E:/Dev/repo\n",
        status:"# branch.oid abc0123456\0# branch.head feature/pagos\0# branch.upstream upstream/feature/pagos\0? nuevo.txt\0",
        config:"remote.origin.url git@github.com:org/repo.git\nremote.upstream.url https://token@github.com/org/repo.git?secret=abc\n"
    }
    const info=await localGit({RunAsync:async spec=>({ok:true,stdout:response[spec.args[3]]})},"E:/Dev/repo")
    assert.deepEqual(info,{name:"repo",branch:"feature/pagos",commit:"abc01234",dirty:true,
        remote:"upstream · https://github.com/org/repo.git"})
    assert.equal(await localGit({RunAsync:async()=>({ok:false})},"E:/Dev/test"),null)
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
            status:`# branch.head ${name}-main\0${name === "api" ? "? nuevo.txt\0" : ""}`,
            config:`remote.origin.url https://example.test/${name}.git`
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
    assert.equal(panel.args[0].border,"border-strong")
    assert.match(control(panel,"git-repo-api").label,/api-main.*Cambios sin confirmar/)
    assert.match(control(panel,"git-repo-web").label,/web-main.*Sin cambios pendientes/)
    control(panel,"git-repo-web").onPress()
    const details=window.panels["git-details"].render({},window.state.popover)
    assert.equal(details.args[0].fill,panel.args[0].fill)
    assert.equal(details.args[0].border,panel.args[0].border)
    assert.equal(details.args[0].opacity,undefined)
    assert.equal(details.args[0].maxW,window.panels["git-details"].width)
    assert.match(JSON.stringify(details),/https:\/\/example\.test\/web\.git/)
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
