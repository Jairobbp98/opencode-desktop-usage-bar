const limits = require("./limits")

// Ask the local CLI for its own quota. No thread, prompt, or token exchange.
async function readCodex(processService) {
    const clientInfo = { name: "usage_bar", title: "Usage Bar", version: "1.1.0" }
    const child = processService.Spawn({
        program: "codex", args: ["app-server"], keepStdin: true, timeout: 15,
        stdin: JSON.stringify({id:1, method:"initialize", params:{clientInfo}}) + "\n"
    })
    let answer
    let partial = ""
    child.Output.Connect((stream, chunk) => {
        if (stream !== "stdout") return
        const lines = (partial + chunk).split("\n")
        partial = ""
        for (const line of lines) {
            if (!line.trim()) continue
            let msg
            try { msg = JSON.parse(line) } catch {
                if (line === lines[lines.length-1] && line.length < 65536) partial = line
                continue
            }
            if (msg.id === 1 && !msg.error) {
                child.Write('{"method":"initialized"}\n{"id":2,"method":"account/rateLimits/read","params":{}}\n')
            } else if (msg.id === 2 || msg.id === 1) {
                answer = msg.result
                child.Kill()
            }
        }
    })
    const exit = await child.WaitAsync()
    if (!answer) throw new Error(exit.timedOut ? "error" : "connect")
    return limits.codex(answer)
}

async function readClaude(get, http) {
    const integrations = await get("/api/integration")
    const connected = integrations.some(i => i.id === "anthropic" && i.connections?.length)
    if (!connected) throw new Error("connect")
    const entries = await get("/api/credential")
    const value = entries.find(e => e.active && e.integrationID === "anthropic")?.value
    if (!value?.access) throw new Error("connect")
    const response = await http.FetchAsync({
        url:"https://api.anthropic.com/api/oauth/usage", timeout:12,
        headers: { Authorization:`Bearer ${value.access}`, "anthropic-beta":"oauth-2025-04-20" }
    })
    if (!response.ok) throw new Error(response.status === 401 ? "connect" : "error")
    return limits.claude(response.json)
}

function providers(ctx) {
    const server = ctx.GetService("Server")
    async function get(path) {
        const response = await server.RequestAsync("GET", "local:" + path, null, {timeout:15})
        if (!response.ok) throw new Error("error")
        return response.json?.data ?? response.json
    }
    return {
        codex: () => readCodex(ctx.GetService("Process")),
        claude: () => readClaude(get, ctx.GetService("Http")),
        go: async () => {
            const data = await get("/api/experimental/usage/limits")
            if (!data?.go) throw new Error("connect")
            return limits.go(data)
        }
    }
}
module.exports = providers
