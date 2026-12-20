import type { SettingsContext, SettingsUI, Tool, ToolSetup } from "../types/desktop"

function settings<Context extends SettingsContext, UI extends SettingsUI, Task>(
    ctx: Context, ui: UI, task: Task,
    [first, ...rest]: [ToolSetup<Context, UI, Task>, ...ToolSetup<Context, UI, Task>[]]
) {
    const changed = ctx.CreateSignal()
    const i18n = ctx.GetService("I18n")
    const t = (key: string) => i18n.T(key,{})
    const refresh = () => changed.Fire()
    function select(tool: Tool | undefined) {
        if (!tool || tool === active) return
        active = tool
        active.enter?.()
        refresh()
    }
    function open(id: string) {
        select(tools.find(tool => tool.id === id))
        ctx.GetService("Layout").OpenSettings("usage-tools")
    }
    const environment = {ctx,ui,task,t,refresh,open}
    let active = first(environment)
    const tools = [active, ...rest.map(setup => setup(environment))]
    ctx.AddSettingsPage({
        id:"usage-tools",title:"Usage Tools",icon:"usage-tools",
        render() {
            const tabs = tools.map(tool => ui.button({
                key:tool.id,text:tool.title(),pressed:tool === active,
                variant:tool === active ? "primary" : "ghost",
                onPress:() => select(tool)
            }))
            return ui.col({gap:18,w:"full"},[
                ui.row({gap:6},tabs),
                active.render()
            ])
        }
    })
}

export = settings
