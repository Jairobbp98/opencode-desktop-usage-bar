const {duration} = require("./limits")

module.exports = function settings({ui,t,i18n,pct,accounts,store,defaults}) {
    const current = {...defaults,...store.Get()}
    const save = (key,value) => store.Set({...defaults,...store.Get(),[key]:value})
    function row(label,control) {
        return ui.row({minH:36,align:"center",justify:"between",gap:12},[
            ui.text(label,{size:13,color:"text-base",minW:0,shrink:true,wrap:true}),control
        ])
    }
    function toggle(key,label) {
        return row(label,ui.switch({key,label,checked:current[key],onChange:e => save(key,e.checked)}))
    }
    function choice(key,label,values,format) {
        return row(label,ui.select({
            key,label,value:String(current[key]),
            options:values.map(value => ({value:String(value),label:format(value)})),
            onChange:e => {
                const value = values.find(item => String(item) === e.value)
                if (value !== undefined) save(key,value)
            }
        }))
    }
    function group(key,rows) {
        return ui.col({gap:4},[
            ui.text(t(key),{size:13,weight:"semibold",color:"text-strong"}),
            ...rows
        ])
    }
    const sections = [group("general",[toggle("visible",t("showBar"))])]
    if (current.visible) {
        sections.push(group("providers",accounts.map(a => toggle(a.id,a.id === "go" ? a.source : a.title))))
        if (accounts.some(a => current[a.id])) sections.push(
            group("appearance",[
                toggle("bars",t("bars")),
                choice("remaining",t("percentage"),[false,true],v => t(v ? "remaining" : "used")),
                toggle("resets",t("reset"))
            ]),
            group("updates",[
                choice("interval",t("refreshEvery"),[1,5,10,15],n => duration(n,i18n)),
                toggle("afterReply",t("afterReply"))
            ]),
            group("alerts",[
                toggle("alerts",t("enableAlerts")),
                ...(current.alerts ? [choice("threshold",t("threshold"),[80,90,95,100],pct)] : [])
            ])
        )
    }
    return ui.col({gap:18},sections)
}
