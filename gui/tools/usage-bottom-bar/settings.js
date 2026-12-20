"use strict";
const limits = require("./limits");
const { duration } = limits;
function settings({ ui, t, i18n, pct, accounts, store, defaults }) {
    const current = { ...defaults, ...store.Get() };
    const save = (key, value) => {
        store.Set({ ...defaults, ...store.Get(), [key]: value });
    };
    function row(label, control, nested = false) {
        return ui.row({ minH: 32, pl: nested ? 12 : 0, align: "center", justify: "between", gap: 12 }, [
            ui.text(label, { size: 13, color: "text-base", minW: 0, shrink: true, wrap: true }), control,
        ]);
    }
    function toggle(key, label) {
        return row(label, ui.switch({ key, label, checked: current[key],
            onChange: (e) => save(key, e.checked) }));
    }
    function choice(key, label, values, format, nested = false) {
        return row(label, ui.select({
            key, label, value: String(current[key]),
            options: values.map(value => ({ value: String(value), label: format(value) })),
            onChange: (e) => {
                const value = values.find(item => String(item) === e.value);
                if (value !== undefined)
                    save(key, value);
            },
        }), nested);
    }
    function group(key, rows, note) {
        return ui.col({ gap: 4, w: "full" }, [
            ui.text(t(key), { size: 14, weight: "semibold", color: "text-strong", wrap: true }),
            ui.col({}, rows),
            ...(note ? [ui.text(t(note), { size: 12, color: "text-base", wrap: true })] : []),
        ]);
    }
    const sections = [group("general", [toggle("visible", t("showBar"))])];
    if (current.visible) {
        sections.push(group("providers", accounts.map(a => toggle(a.id, a.id === "go" ? a.source : a.title)), "providersDescription"));
        if (accounts.some(a => current[a.id]))
            sections.push(group("appearance", [
                toggle("bars", t("bars")),
                choice("remaining", t("percentage"), [false, true], v => t(v ? "remaining" : "used")),
                toggle("resets", t("reset")),
            ]), group("updates", [
                choice("interval", t("refreshEvery"), [1, 5, 10, 15], n => duration(n, i18n)),
                toggle("afterReply", t("afterReply")),
            ]), group("alerts", [
                toggle("alerts", t("enableAlerts")),
                ...(current.alerts ? [choice("threshold", t("threshold"), [80, 90, 95, 100], pct, true)] : []),
            ]));
    }
    return ui.col({ gap: 12 }, sections.flatMap((section, index) => index ? [ui.box({ w: "full", h: 1, fill: "border-weak" }), section] : [section]));
}
module.exports = settings;
