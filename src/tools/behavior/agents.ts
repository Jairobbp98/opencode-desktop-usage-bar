// Rune's data directory is private to the plugin. Use a fixed local helper for
// the global file. Only stdin carries the draft, never the command line.
import helper = require("./agents-source")

type AgentsRequest = {
    action: "read" | "save"
    expected?: string | null | undefined
    content?: string | undefined
}

type AgentsResult =
    | { conflict: true }
    | { conflict?: false; content: string | null }

type ProcessOutput =
    | { ok: false; stdout?: string }
    | { ok: true; stdout: string }

type ProcessService = {
    RunAsync(options: {
        program: string
        args: string[]
        timeout: number
        stdin: string
    }): Promise<ProcessOutput>
}

async function agents(processService: ProcessService, request: AgentsRequest): Promise<AgentsResult> {
    const output = await processService.RunAsync({
        program:"node",args:["-e",helper],timeout:10,stdin:JSON.stringify(request)
    })
    if (!output.ok) throw Error("agentsIO")
    const result: unknown = JSON.parse(output.stdout)
    if (!result || typeof result !== "object") throw Error("agentsIO")
    if ("conflict" in result && result.conflict === true) return {conflict:true}
    if ("content" in result && (result.content === null || typeof result.content === "string"))
        return {content:result.content}
    throw Error("agentsIO")
}

export = agents
