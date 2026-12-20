const agents = require("./agents")

module.exports = function behavior({ctx,ui,task,t,refresh}) {
    const editor = ctx.CreateEditor("")
    const state = {busy:false,ready:false,message:"",confirm:false,info:false}
    const normalize = raw => (raw ?? "").replace(/^\uFEFF/,"").replace(/\r\n/g,"\n")
    const dirty = () => state.ready && editor.Text() !== normalize(state.raw)
    editor.Changed.Connect(() => {
        state.confirm = false
        if (state.message !== "conflict") state.message = ""
        refresh()
    })
    function run(save) {
        if (state.busy || (save && (!dirty() || state.message === "conflict"))) return
        state.busy = true
        state.confirm = false
        state.message = ""
        const request = {action:save ? "save" : "read"}
        if (save) {
            request.expected = state.raw
            const bom = state.raw?.startsWith("\uFEFF") ? "\uFEFF" : ""
            const eol = state.raw?.includes("\r\n") ? "\r\n" : "\n"
            request.content = bom + editor.Text().replace(/\r?\n/g,eol)
        }
        refresh()
        task.spawn(async () => {
            try {
                const result = await agents(ctx.GetService("Process"),request)
                if (result.conflict) {
                    state.message = "conflict"
                    return
                }
                state.raw = result.content
                state.ready = true
                if (!save) editor.SetText(normalize(state.raw))
                state.message = save ? "saved" : ""
            } catch {
                state.message = save ? "saveError" : "readError"
            } finally {
                state.busy = false
                refresh()
            }
        })
    }
    function reload() {
        if (dirty() && !state.confirm) {
            state.confirm = true
            refresh()
        } else run(false)
    }
    function button(key,label,onPress,disabled=false,variant="outline") {
        return ui.button({key,text:t(label),variant,disabled:state.busy || disabled,onPress})
    }
    return {
        id:"behavior",title:() => t("behavior") + (dirty() ? " •" : ""),
        enter() { if (!dirty()) run(false) },
        render() {
            const modified = dirty()
            const message = state.busy ? "loading" : state.confirm ? "confirmDiscard" : state.message
            const error = ["conflict","readError","saveError"].includes(message)
            const actions = state.confirm ? [
                button("cancel","cancel",() => {state.confirm=false;refresh()}),
                button("confirm","discard",reload)
            ] : [
                button("reload",modified ? "discard" : "reload",reload),
                button("save","save",() => run(true),!modified || state.message === "conflict","primary")
            ]
            return ui.col({gap:12},[
                ui.row({align:"center",gap:6},[
                    ui.text(t("globalAgents"),{weight:"semibold",size:14,color:"text-strong"}),
                    ui.iconButton({key:"info",icon:"usage-info",label:t("agentsInfo"),
                        help:t("agentsInfo"),size:"small",variant:"ghost",
                        onPress:() => {state.info=!state.info;refresh()}})
                ]),
                ...(state.info ? [ui.text(t("agentsInfo"),{wrap:true,color:"text-weak"})] : []),
                ui.field({key:"instructions",editor,label:t("globalAgents"),mono:true,multiline:true,
                    w:"full",minH:240,maxH:460,readOnly:state.busy || !state.ready}),
                ...(message ? [ui.text(t(message),{wrap:true,color:error ? "status-danger" : "text-weak"})] : []),
                ui.row({justify:"end",gap:8},actions)
            ])
        }
    }
}
