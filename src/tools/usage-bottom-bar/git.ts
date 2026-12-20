import record = require("./json")
import type {
    GitLocation,
    GitRepository,
    ProcessService,
    ServerService,
    WorkspaceService,
} from "./types"

const folderName = (path: string): string => path.replace(/[\\/]+$/, "").split(/[\\/]/).pop()!

// Strip user info and request parameters before a configured URL reaches the UI.
function remoteAddress(url: string): string {
    return url.replace(/^([a-z][\w+.-]*:\/\/)[^/]*@/i, "$1")
        .replace(/^[^/\\:@]+@(?=[^/\\]+:)/, "")
        .split(/[?#]/, 1)[0]!.replace(/[\x00-\x1f\x7f]/g, "")
}

const normalizedPath = (path: string): string => {
    const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "")
    return /^(?:[a-z]:|\/\/)/i.test(normalized) ? normalized.toLowerCase() : normalized
}

async function localGit(process: ProcessService, directory: string, exactRoot = false): Promise<GitRepository | null> {
    const run = (args: string[]) => process.RunAsync({
        program: "git", args: ["--no-optional-locks", "-c", "core.fsmonitor=false", ...args], cwd: directory, timeout: 5,
    })
    const root = await run(["rev-parse", "--show-toplevel"])
    if (!root.ok) return null
    const rootPath = root.stdout.replace(/\r?\n$/, "")
    if (exactRoot && normalizedPath(rootPath) !== normalizedPath(directory)) return null
    const [status, config] = await Promise.all([
        run(["status", "--porcelain=v2", "-z", "--branch", "--no-ahead-behind", "--untracked-files=normal"]),
        run(["config", "--get-regexp", "^remote\\..*\\.url$"]),
    ])
    if (!status.ok) return null
    const entries = status.stdout.split("\0").filter(Boolean)
    const head = entries.find(line => line.startsWith("# branch.head "))?.slice(14)
    const oid = entries.find(line => line.startsWith("# branch.oid "))?.slice(13)
    const commit = oid !== undefined && /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(oid) ? oid.slice(0, 8) : undefined
    let commitSubject: string | undefined
    if (commit) {
        // Read the same commit reported by status even if HEAD moves during the refresh.
        const message = await run(["log", "-1", "--format=%s", "--encoding=UTF-8", "--no-notes",
            "--no-show-signature", oid!, "--"]).catch(() => null)
        if (message?.ok) commitSubject = message.stdout.trim() || undefined
    }
    const remotes = config.ok ? config.stdout.split(/\r?\n/).flatMap(line => {
        const match = line.match(/^remote\.(.+)\.url (.+)$/)
        return match ? [{ name: match[1]!, url: match[2]! }] : []
    }) : []
    const upstream = entries.find(line => line.startsWith("# branch.upstream "))?.slice(18)
    const remote = remotes.find(({ name }) => upstream?.startsWith(`${name}/`)) ??
        remotes.find(({ name }) => name === "origin") ?? remotes[0]
    return {
        name: folderName(rootPath),
        branch: head === "(detached)" ? null : head,
        commit,
        commitSubject,
        dirty: entries.some(line => /^[12u?] /.test(line)),
        remote: remote ? `${remote.name} · ${remoteAddress(remote.url)}` : null,
    }
}

async function localRepositories(process: ProcessService, workspace: WorkspaceService,
    directory: string): Promise<GitRepository[]> {
    const current = await localGit(process, directory)
    if (current) return [current]

    const children = (await workspace.ListDirAsync(directory)).filter(entry => entry.isDir)
    const base = directory.replace(/[\\/]+$/, "")
    const repositories: GitRepository[] = []
    // Probe only direct children; avoid launching Git in folders without their own marker.
    for (let index = 0; index < children.length; index += 8) {
        const results = await Promise.allSettled(children.slice(index, index + 8).map(async entry => {
            const path = `${base}/${entry.name}`
            const marker = await workspace.StatAsync(`${path}/.git`)
            return marker.exists ? localGit(process, path, true) : null
        }))
        for (const result of results) {
            if (result.status === "fulfilled" && result.value) repositories.push(result.value)
        }
    }
    return repositories
}

async function serverGit(server: ServerService, location: GitLocation): Promise<GitRepository | null> {
    const query = `?location%5Bdirectory%5D=${server.EncodeUri(location.directory)}`
    async function read(path: string): Promise<unknown> {
        const response = await server.RequestAsync("GET", path + query, null, { server: location.serverId, timeout: 5 })
        return response.ok ? record(response.json)?.data : null
    }
    const vcs = record(await read("/api/vcs"))
    if (vcs?.provider !== "git") return null
    const status = await read("/api/vcs/status")
    const branch = record(vcs.branch)?.current
    return {
        name: folderName(location.directory), branch: typeof branch === "string" || branch === null ? branch : undefined,
        dirty: Array.isArray(status) ? status.length > 0 : null,
    }
}

export = { localGit, localRepositories, serverGit }
