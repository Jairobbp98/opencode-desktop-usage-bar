import agents = require("./agents")

type Action = "read" | "save"
type Operation = Action | null
type Message = "" | "conflict" | "saved" | "saveError" | "readError"

type Timer = { cancel(): void }

type Task = {
    delay(seconds: number, callback: () => void): Timer
    spawn(callback: () => Promise<void>): void
}

type Editor = {
    Text(): string
    SetText(text: string): void
    Changed: { Connect(callback: () => void): void }
}

type Context = {
    CreateEditor(initial: string): Editor
    GetService(name: "Process"): Parameters<typeof agents>[0]
}

type Ui = {
    button(props: Record<string, unknown>): unknown
    col(props: Record<string, unknown>, children: unknown[]): unknown
    row(props: Record<string, unknown>, children: unknown[]): unknown
    text(content: string, props?: Record<string, unknown>): unknown
    iconButton(props: Record<string, unknown>): unknown
    field(props: Record<string, unknown>): unknown
    box(props: Record<string, unknown>, children: unknown[]): unknown
}

type BehaviorOptions = {
    ctx: Context
    ui: Ui
    task: Task
    t: (key: string) => string
    refresh: () => void
}

type State = {
    operation: Operation
    ready: boolean
    message: Message
    confirm: boolean
    info: boolean
    raw?: string | null | undefined
    baseline?: string | undefined
}

function behavior({ctx,ui,task,t,refresh}: BehaviorOptions) {
    const editor = ctx.CreateEditor("")
    const state: State = {operation:null,ready:false,message:"",confirm:false,info:false}
    let timer: Timer | undefined
    const normalize = (raw: string | null | undefined) => (raw ?? "").replace(/^\uFEFF/,"").replace(/\r\n/g,"\n")
    const dirty = () => state.ready && editor.Text() !== state.baseline
    const canAutoSave = () => dirty() && !state.confirm &&
        !["conflict","readError","saveError"].includes(state.message)

    function cancelTimer() {
        timer?.cancel()
        timer = undefined
    }

    function schedule() {
        cancelTimer()
        if (!canAutoSave() && state.operation !== "save") return
        timer = task.delay(0.75, () => {
            timer = undefined
            if (canAutoSave()) run("save")
        })
    }

    editor.Changed.Connect(() => {
        state.confirm = false
        schedule()
        refresh()
    })
    function run(action: Action) {
        const save = action === "save"
        if (state.operation || (save && !dirty())) return
        cancelTimer()
        state.operation = action
        state.confirm = false
        state.message = ""
        const request: Parameters<typeof agents>[1] = {action}
        const draft = save ? editor.Text() : undefined
        if (draft !== undefined) {
            request.expected = state.raw
            const bom = state.raw?.startsWith("\uFEFF") ? "\uFEFF" : ""
            const eol = state.raw?.includes("\r\n") ? "\r\n" : "\n"
            request.content = bom + draft.replace(/\r?\n/g,eol)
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
                state.baseline = draft ?? normalize(state.raw)
                state.ready = true
                if (!save) editor.SetText(state.baseline)
                state.message = save ? "saved" : ""
            } catch {
                state.message = save ? "saveError" : "readError"
            } finally {
                state.operation = null
                if (!timer && canAutoSave()) run("save")
                refresh()
            }
        })
    }
    function reload() {
        if (dirty() && !state.confirm) {
            cancelTimer()
            state.confirm = true
            refresh()
        } else run("read")
    }
    function button(key: string, label: string, onPress: () => void, variant = "outline") {
        return ui.button({key,text:t(label),variant,disabled:!!state.operation,onPress})
    }
    return {
        id:"behavior",title:() => t("behavior") + (dirty() ? " •" : ""),
        enter() { if (!dirty()) run("read") },
        render() {
            const modified = dirty()
            const status = state.message
            const error = ["conflict","readError","saveError"].includes(status)
            const message = state.confirm ? "confirmDiscard" :
                state.operation === "read" ? "loading" : error ? status :
                state.operation === "save" ? "saving" : modified ? "savePending" : status
            const actions = state.confirm ? [
                button("cancel","cancel",() => {state.confirm=false;schedule();refresh()}),
                button("confirm","discard",reload)
            ] : [
                button("reload",modified ? "discard" : "reload",reload),
                ...(status === "saveError" && modified ?
                    [button("retry-save","retry",() => run("save"),"primary")] : [])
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
                    w:"full",minH:240,maxH:460,readOnly:state.operation === "read" || !state.ready}),
                ui.box({minH:18},message ?
                    [ui.text(t(message),{wrap:true,color:error && !state.confirm ? "status-danger" : "text-base"})] : []),
                ui.row({justify:"end",gap:8},actions)
            ])
        }
    }
}

export = behavior
