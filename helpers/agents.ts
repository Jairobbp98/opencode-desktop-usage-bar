const fs: typeof import("node:fs") = require("node:fs")
const path: typeof import("node:path") = require("node:path")
const os: typeof import("node:os") = require("node:os")

type HelperRequest = {
    action?: string
    expected?: string | null
    content?: string
}

type ReadResult = { content: null } | { content: string; mode: number }

const home = os.homedir()
const config = process.env.XDG_CONFIG_HOME || path.join(home, ".config")
if (!path.isAbsolute(config)) throw Error("Invalid config directory")
const dir = path.join(config, "opencode")
const file = path.join(dir, "AGENTS.md")
const request = JSON.parse(fs.readFileSync(0, "utf8")) as HelperRequest
const limit = 256 * 1024

function read(): ReadResult {
    const stat = fs.lstatSync(file, {throwIfNoEntry:false})
    if (!stat) return {content:null}
    if (!stat.isFile() || stat.size > limit) throw Error("Unsupported file")
    const data = fs.readFileSync(file)
    const content = data.toString("utf8")
    if (content.includes("\0") || !Buffer.from(content).equals(data)) throw Error("Invalid text")
    return {content,mode:stat.mode & 0o777}
}

function save(): {content:string} | {conflict:true} {
    const {expected, content} = request
    if (typeof content !== "string" || content.includes("\0") || Buffer.byteLength(content) > limit)
        throw Error("Unsupported content")
    fs.mkdirSync(dir,{recursive:true,mode:0o700})
    const temp = file + ".usage-tools.tmp"
    const fd = fs.openSync(temp,"wx",0o600)
    try {
        try { fs.writeFileSync(fd,content) } finally { fs.closeSync(fd) }
        const current = read()
        if (current.content !== expected) return {conflict:true}
        if (current.content === null) fs.linkSync(temp,file)
        else {
            fs.accessSync(file,fs.constants.W_OK)
            fs.chmodSync(temp,current.mode)
            fs.renameSync(temp,file)
        }
        return {content}
    } finally {
        fs.rmSync(temp,{force:true})
    }
}

process.stdout.write(JSON.stringify(request.action === "save" ? save() : read()))
