import limits = require("./limits")
import type { Preferences, SettingsOptions, UiNode } from "./types"

const { duration } = limits

function settings({ ui, t, i18n, pct, accounts, store, defaults }: SettingsOptions): UiNode {
    const current: Preferences = { ...defaults, ...store.Get() }
    const save = (key: keyof Preferences, value: Preferences[keyof Preferences]): void => {
        store.Set({ ...defaults, ...store.Get(), [key]: value } as Preferences)
    }
    function row(label: string, control: UiNode, nested = false): UiNode {
        return ui.row({ minH: 32, pl: nested ? 12 : 0, align: "center", justify: "between", gap: 12 }, [
            ui.text(label, { size: 13, color: "text-base", minW: 0, shrink: true, wrap: true }), control,
        ])
    }
    function toggle(key: "visible" | "codex" | "claude" | "go" | "bars" | "remaining" | "resets" | "alerts" | "afterReply",
        label: string): UiNode {
        return row(label, ui.switch({ key, label, checked: current[key],
            onChange: (e: { checked: boolean }) => save(key, e.checked) }))
    }
    function choice<T extends boolean | number>(key: "remaining" | "interval" | "threshold", label: string,
        values: readonly T[], format: (value: T) => string, nested = false): UiNode {
        return row(label, ui.select({
            key, label, value: String(current[key]),
            options: values.map(value => ({ value: String(value), label: format(value) })),
            onChange: (e: { value: string }) => {
                const value = values.find(item => String(item) === e.value)
                if (value !== undefined) save(key, value)
            },
        }), nested)
    }
    function group(key: string, rows: UiNode[], note?: string): UiNode {
        return ui.col({ gap: 4, w: "full" }, [
            ui.text(t(key), { size: 14, weight: "semibold", color: "text-strong", wrap: true }),
            ui.col({}, rows),
            ...(note ? [ui.text(t(note), { size: 12, color: "text-base", wrap: true })] : []),
        ])
    }
    const sections: UiNode[] = [group("general", [toggle("visible", t("showBar"))])]
    if (current.visible) {
        sections.push(group("providers", accounts.map(a => toggle(a.id, a.id === "go" ? a.source : a.title)),
            "providersDescription"))
        if (accounts.some(a => current[a.id])) sections.push(
            group("appearance", [
                toggle("bars", t("bars")),
                choice("remaining", t("percentage"), [false, true], v => t(v ? "remaining" : "used")),
                toggle("resets", t("reset")),
            ]),
            group("updates", [
                choice("interval", t("refreshEvery"), [1, 5, 10, 15], n => duration(n, i18n)),
                toggle("afterReply", t("afterReply")),
            ]),
            group("alerts", [
                toggle("alerts", t("enableAlerts")),
                ...(current.alerts ? [choice("threshold", t("threshold"), [80, 90, 95, 100], pct, true)] : []),
            ]),
        )
    }
    return ui.col({ gap: 12 }, sections.flatMap((section, index) =>
        index ? [ui.box({ w: "full", h: 1, fill: "border-weak" }), section] : [section]))
}

export = settings
