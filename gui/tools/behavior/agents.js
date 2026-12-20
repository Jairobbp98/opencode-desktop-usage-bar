// Rune's data directory is private to the plugin. Use a fixed local helper for
// the global file. Only stdin carries the draft, never the command line.
const helper = String.raw`
const fs = require("node:fs")
const path = require("node:path")
const home = require("node:os").homedir()
const config = process.env.XDG_CONFIG_HOME || path.join(home, ".config")
if (!path.isAbsolute(config)) throw Error("Invalid config directory")
const dir = path.join(config, "opencode")
const file = path.join(dir, "AGENTS.md")
const request = JSON.parse(fs.readFileSync(0, "utf8"))
const limit = 256 * 1024
function read() {
    const stat = fs.lstatSync(file, {throwIfNoEntry:false})
    if (!stat) return {content:null}
    if (!stat.isFile() || stat.size > limit) throw Error("Unsupported file")
    const data = fs.readFileSync(file)
    const content = data.toString("utf8")
    if (content.includes("\0") || !Buffer.from(content).equals(data)) throw Error("Invalid text")
    return {content,mode:stat.mode & 0o777}
}
function save() {
    const {expected,content} = request
    if (typeof content !== "string" || content.includes("\0") || Buffer.byteLength(content) > limit)
        throw Error("Unsupported content")
    fs.mkdirSync(dir,{recursive:true,mode:0o700})
    const temp = file + ".usage-tools.tmp"
    const fd = fs.openSync(temp,"wx",0o600)
    try {
        try { fs.writeFileSync(fd,content) } finally { fs.closeSync(fd) }
        const current = read()
        if (current.content !== expected) return {conflict:true}
        if (expected === null) fs.linkSync(temp,file)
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
`

module.exports = async function agents(processService,request) {
    const output = await processService.RunAsync({
        program:"node",args:["-e",helper],timeout:10,stdin:JSON.stringify(request)
    })
    if (!output.ok) throw Error("agentsIO")
    const result = JSON.parse(output.stdout)
    if (!result.conflict && result.content !== null && typeof result.content !== "string")
        throw Error("agentsIO")
    return result
}
