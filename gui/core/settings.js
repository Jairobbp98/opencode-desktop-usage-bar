"use strict";
function settings(ctx, ui, task, [first, ...rest]) {
    const changed = ctx.CreateSignal();
    const i18n = ctx.GetService("I18n");
    const t = (key) => i18n.T(key, {});
    const refresh = () => changed.Fire();
    function select(tool) {
        if (!tool || tool === active)
            return;
        active = tool;
        active.enter?.();
        refresh();
    }
    function open(id) {
        select(tools.find(tool => tool.id === id));
        ctx.GetService("Layout").OpenSettings("usage-tools");
    }
    const environment = { ctx, ui, task, t, refresh, open };
    let active = first(environment);
    const tools = [active, ...rest.map(setup => setup(environment))];
    ctx.AddSettingsPage({
        id: "usage-tools", title: "Usage Tools", icon: "usage-tools",
        render() {
            const tabs = tools.map(tool => ui.button({
                key: tool.id, text: tool.title(), pressed: tool === active,
                variant: tool === active ? "primary" : "ghost",
                onPress: () => select(tool)
            }));
            return ui.col({ gap: 18, w: "full" }, [
                ui.row({ gap: 6 }, tabs),
                active.render()
            ]);
        }
    });
}
module.exports = settings;
