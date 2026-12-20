import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"

const buildDirectory = ".build"
const targets = {
    gui: "tsconfig.json",
    node: "tsconfig.node.json",
    preview: "tsconfig.preview.json",
}
const helper = "tools/behavior/agents-source.js"
const preview = "preview/preview.js"

function run(args: string[]) {
    const result = spawnSync(process.execPath, args, { stdio: "inherit" })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(`Command failed: node ${args.join(" ")}`)
}

function javascriptFiles(directory: string): string[] {
    return readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name.endsWith(".js"))
        .map(entry => relative(directory, join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
}

function compile(staging: string) {
    for (const [target, config] of Object.entries(targets)) {
        run(["node_modules/typescript/bin/tsc", "-p", config, "--outDir", join(staging, target)])
    }

    const outputs = new Map<string, string>()
    for (const file of javascriptFiles(join(staging, "gui"))) {
        outputs.set(`gui/${file}`, readFileSync(join(staging, "gui", file), "utf8"))
    }
    const helperSource = readFileSync(join(staging, "node/helpers/agents.js"), "utf8")
    const embeddedHelper = JSON.stringify(helperSource).replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029")
    outputs.set(`gui/${helper}`, `"use strict";\nmodule.exports = ${embeddedHelper};\n`)
    outputs.set(preview, readFileSync(join(staging, preview), "utf8"))

    const stale = javascriptFiles("gui").filter(file => !outputs.has(`gui/${file}`))
    if (stale.length) throw new Error(`Obsolete JavaScript in gui/: ${stale.join(", ")}`)

    return outputs
}

function build(mode?: "--check" | "--test") {
    mkdirSync(buildDirectory, { recursive: true })
    const staging = mkdtempSync(join(buildDirectory, "run-"))
    try {
        const outputs = compile(staging)
        const updated = [...outputs].filter(([file, content]) => {
            try { return readFileSync(file, "utf8") !== content }
            catch (error) {
                if ((error as NodeJS.ErrnoException).code === "ENOENT") return true
                throw error
            }
        })
        if (mode === "--check") {
            if (updated.length) {
                throw new Error(`Generated files are out of date. Run npm run build:\n${updated.map(([file]) => file).join("\n")}`)
            }
        } else {
            for (const [file, content] of updated) {
                mkdirSync(dirname(file), { recursive: true })
                writeFileSync(file, content)
            }
        }
        if (mode) {
            run(["--test", `${staging.replaceAll("\\", "/")}/node/tests/**/*.test.js`])
        }
    } finally {
        rmSync(staging, { recursive: true, force: true })
    }
}

function watchBuild() {
    let pending: ReturnType<typeof setTimeout> | undefined
    function rebuild() {
        try { build() }
        catch (error) { console.error(error instanceof Error ? error.message : error) }
    }
    function schedule() {
        clearTimeout(pending)
        pending = setTimeout(rebuild, 100)
    }
    for (const directory of ["src", "helpers", "tests", "scripts", "preview"]) {
        watch(directory, { recursive: true }, (_event, filename) => {
            if (!filename || /\.(?:ts|mts|cts)$/.test(filename)) schedule()
        })
    }
    for (const config of [...Object.values(targets), "tsconfig.base.json"]) watch(config, schedule)
    rebuild()
}

const mode = process.argv[2]
if (mode === "--clean") {
    rmSync(buildDirectory, { recursive: true, force: true })
} else if (mode === "--watch") {
    watchBuild()
} else {
    build(mode === "--check" || mode === "--test" ? mode : undefined)
}
