import limits = require("./limits")
import record = require("./json")
import type { AppContext, HttpService, ProcessService, UsageRow } from "./types"

// Ask the local CLI for its own quota. No thread, prompt, or token exchange.
async function readCodex(processService: ProcessService): Promise<UsageRow[]> {
    const clientInfo = { name: "opencode_usage_tools", title: "OpenCode Usage Tools", version: "2.0.0" }
    const child = processService.Spawn({
        program: "codex", args: ["app-server"], keepStdin: true, timeout: 15,
        stdin: JSON.stringify({ id: 1, method: "initialize", params: { clientInfo } }) + "\n",
    })
    let answer: unknown
    let failure: "error" | "connect" = "error"
    let partial = ""
    child.Output.Connect((stream, chunk) => {
        if (stream !== "stdout") return
        const lines = (partial + chunk).split("\n")
        partial = lines.pop() ?? ""
        if (partial.length > 65536) partial = ""
        for (const line of lines) {
            let msg: Record<string, unknown> | undefined
            try { msg = record(JSON.parse(line)) } catch { continue }
            if (msg?.id === 1 && !msg.error) {
                child.Write('{"method":"initialized"}\n{"id":2,"method":"account/read","params":{"refreshToken":false}}\n')
            } else if (msg?.id === 2 && msg.result) {
                const account = record(record(msg.result)?.account)
                if (account?.type === "chatgpt" && account.planType !== "free") {
                    child.Write('{"id":3,"method":"account/rateLimits/read","params":{}}\n')
                } else {
                    failure = "connect"
                    child.Kill()
                }
            } else if (msg && typeof msg.id === "number" && [1, 2, 3].includes(msg.id)) {
                answer = msg.result
                child.Kill()
            }
        }
    })
    const exit = await child.WaitAsync()
    if (!answer) throw new Error(exit.timedOut ? "error" : failure)
    return limits.codex(answer)
}

type GetJson = (path: string) => Promise<unknown>

async function readClaude(get: GetJson, http: HttpService): Promise<UsageRow[]> {
    const integrations = await get("/api/integration")
    if (!Array.isArray(integrations)) throw new Error("error")
    const connected = integrations.map(record).some(i =>
        i?.id === "anthropic" && Array.isArray(i.connections) && i.connections.length > 0)
    if (!connected) throw new Error("connect")
    const entries = await get("/api/credential")
    if (!Array.isArray(entries)) throw new Error("error")
    const entry = entries.map(record).find(e => e?.active === true && e.integrationID === "anthropic")
    const access = record(entry?.value)?.access
    if (typeof access !== "string" || !access) throw new Error("connect")
    const response = await http.FetchAsync({
        url: "https://api.anthropic.com/api/oauth/usage", timeout: 12,
        headers: { Authorization: `Bearer ${access}`, "anthropic-beta": "oauth-2025-04-20" },
    })
    if (!response.ok) throw new Error(response.status === 401 ? "connect" : "error")
    return limits.claude(response.json)
}

function providers(ctx: AppContext) {
    const server = ctx.GetService("Server")
    async function get(path: string): Promise<unknown> {
        const response = await server.RequestAsync("GET", "local:" + path, null, { timeout: 15 })
        if (!response.ok) throw new Error("error")
        return record(response.json)?.data ?? response.json
    }
    return {
        codex: () => readCodex(ctx.GetService("Process")),
        claude: () => readClaude(get, ctx.GetService("Http")),
        go: async (): Promise<UsageRow[]> => {
            const data = await get("/api/experimental/usage/limits")
            if (!record(data)?.go) throw new Error("connect")
            return limits.go(data)
        },
    }
}
export = providers
