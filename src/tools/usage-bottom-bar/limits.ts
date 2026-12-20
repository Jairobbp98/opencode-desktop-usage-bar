import record = require("./json")
import type { I18nService, UsageRow } from "./types"

const missing = "error"

function meter(label: string | number, used: unknown, reset: unknown): UsageRow | null {
    if (typeof used !== "number" || !Number.isFinite(used) || used < 0) return null
    return {
        label,
        used: Math.min(100, Math.round(used)),
        reset: typeof reset === "number" && Number.isFinite(reset) && reset > 0 ? reset : null,
    }
}

function windows(items: Array<UsageRow | null>): UsageRow[] {
    const rows = items.filter((row): row is UsageRow => Boolean(row))
    if (!rows.length) throw new Error(missing)
    return rows
}

function codex(data?: unknown): UsageRow[] {
    const result = record(data)
    const limits = record(record(result?.rateLimitsByLimitId)?.codex) ?? record(result?.rateLimits)
    return windows([limits?.primary, limits?.secondary].map((window, i) => {
        const w = record(window)
        const m = w?.windowDurationMins
        const name = m === 10080 ? "weekly" : m === 300 ? "five" :
            typeof m === "number" && Number.isFinite(m) && m > 0 ? m : (i ? "weekly" : "rolling")
        const resetsAt = w?.resetsAt
        return meter(name, w?.usedPercent, typeof resetsAt === "number" ? resetsAt * 1000 : null)
    }))
}

function go(data?: unknown): UsageRow[] {
    const windowsByName = record(record(data)?.go)
    return windows((["rolling", "weekly", "monthly"] as const).map(key => {
        const w = record(windowsByName?.[key])
        return meter(key, w?.percent, w?.resetsAt)
    }))
}

function claude(data?: unknown): UsageRow[] {
    const windowsByName = record(data)
    return windows(([["five_hour", "five"], ["seven_day", "weekly"], ["seven_day_sonnet", "Sonnet"],
        ["seven_day_opus", "Opus"]] as const).map(([key, name]) => {
        const w = record(windowsByName?.[key])
        return meter(name, w?.utilization, typeof w?.resets_at === "string" ? Date.parse(w.resets_at) : null)
    }))
}

function duration(m: number, i18n: I18nService): string {
    if (m <= 0) return i18n.T("now")
    const hours = Math.floor(m / 60)
    return i18n.T(hours >= 24 ? "days" : hours ? "hours" : "minutes", {
        days: i18n.Number(Math.floor(hours / 24)), hours: i18n.Number(hours % 24), minutes: i18n.Number(m % 60),
    })
}

function color(n: number): string {
    return n >= 95 ? "status-danger-strong" : n >= 80 ? "status-danger" :
        n >= 60 ? "status-warning" : "status-success"
}

export = { codex, claude, go, duration, color }
