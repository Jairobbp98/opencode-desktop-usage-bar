const missing = "error"

function meter(label, used, reset) {
    if (!Number.isFinite(used) || used < 0) return null
    return { label, used: Math.min(100, Math.round(used)), reset: Number.isFinite(reset) && reset > 0 ? reset : null }
}

function windows(items) {
    const rows = items.filter(Boolean)
    if (!rows.length) throw new Error(missing)
    return rows
}

function codex(data) {
    const limits = data?.rateLimitsByLimitId?.codex || data?.rateLimits
    return windows([limits?.primary, limits?.secondary].map((w, i) => {
        const m = w?.windowDurationMins
        const name = m === 10080 ? "weekly" : m === 300 ? "five" : m > 0 ? m : (i ? "weekly" : "rolling")
        return meter(name, w?.usedPercent, w?.resetsAt * 1000)
    }))
}

function go(data) {
    return windows(["rolling","weekly","monthly"].map(key => {
        const w = data?.go?.[key]
        return meter(key, w?.percent, w?.resetsAt)
    }))
}

function claude(data) {
    return windows([["five_hour","five"],["seven_day","weekly"],["seven_day_sonnet","Sonnet"],
        ["seven_day_opus","Opus"]].map(([key,name]) => {
        const w = data?.[key]
        return meter(name, w?.utilization, w?.resets_at ? Date.parse(w.resets_at) : null)
    }))
}

function duration(m, i18n) {
    if (m <= 0) return i18n.T("now")
    const hours = Math.floor(m / 60)
    return i18n.T(hours >= 24 ? "days" : hours ? "hours" : "minutes", {
        days:i18n.Number(Math.floor(hours/24)), hours:i18n.Number(hours%24), minutes:i18n.Number(m%60)
    })
}

function color(n) {
    return n >= 95 ? "status-danger-strong" : n >= 80 ? "status-danger" :
        n >= 60 ? "status-warning" : "status-success"
}

module.exports = { codex, claude, go, duration, color }
