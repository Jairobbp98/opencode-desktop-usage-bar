import test = require("node:test");
import assert = require("node:assert/strict");
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { control, testWindow } from "./support/desktop";
import type { UiProps } from "./support/desktop";
import type {
    ProcessRunRequest,
    ProcessRunResult,
    ProcessService
} from "./support/contracts";

test("Behavior safely creates, preserves and reloads local instructions", async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "usage-tools-"));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const file = path.join(dir, "opencode", "AGENTS.md");
    let calls = 0;
    const service: ProcessService = {
        async RunAsync({ program, args, stdin }: ProcessRunRequest): Promise<ProcessRunResult> {
            calls++;
            assert.equal(program, "node");
            assert.ok(!args.join("").includes("private draft"));
            const result = spawnSync(process.execPath, args, {
                input: stdin,
                encoding: "utf8",
                env: { ...process.env, XDG_CONFIG_HOME: dir, HOME: dir, USERPROFILE: dir }
            });
            return { ok: result.status === 0, stdout: result.stdout };
        }
    };
    const { state, page, pending, runTimer } = testWindow({ process: service });
    const get = (key: string): UiProps | undefined => control(page.render(), key);
    const click = async (key: string): Promise<void> => {
        get(key)!.onPress!();
        await Promise.all(pending);
    };
    const autosave = async (): Promise<void> => {
        runTimer(0.75);
        await Promise.all(pending);
    };
    assert.equal(calls, 0);
    await click("behavior");
    assert.ok(!fs.existsSync(file));
    assert.equal(get("save"), undefined);
    state.editor.SetText("discard this pending edit");
    await click("reload");
    await autosave();
    assert.equal(calls, 1);
    await click("confirm");
    assert.equal(state.text, "");
    assert.ok(!fs.existsSync(file));
    const draft = "private draft ${test} `hello` 😺\n";
    state.editor.SetText("private");
    state.editor.SetText(draft);
    await click("usage-bottom-bar");
    assert.equal(calls, 2);
    await autosave();
    assert.equal(calls, 3);
    await click("behavior");
    assert.equal(state.text, draft);
    assert.equal(fs.readFileSync(file, "utf8"), draft);
    state.editor.SetText("changed");
    const other = "\uFEFF# External\r\n";
    fs.writeFileSync(file, other);
    await autosave();
    assert.equal(fs.readFileSync(file, "utf8"), other);
    assert.equal(state.text, "changed");
    state.editor.SetText("changed again");
    await autosave();
    assert.equal(fs.readFileSync(file, "utf8"), other);
    await click("reload");
    await click("cancel");
    assert.equal(state.text, "changed again");
    await click("reload");
    await click("confirm");
    assert.equal(state.text, "# External\n");
    state.editor.SetText("# New\n");
    await autosave();
    assert.equal(fs.readFileSync(file, "utf8"), "\uFEFF# New\r\n");
    fs.writeFileSync(file, Buffer.from([0xff]));
    await click("reload");
    assert.match(JSON.stringify(page.render()), /No se pudo leer/);
    assert.deepEqual(fs.readFileSync(file), Buffer.from([0xff]));
});

test("Behavior keeps failed saves editable without disclosing host errors", async () => {
    let fail = false;
    const service: ProcessService = {
        async RunAsync({ stdin }: ProcessRunRequest): Promise<ProcessRunResult> {
            if (fail) throw Error("private host error");
            assert.ok(stdin !== undefined);
            const { content = "before" } = JSON.parse(stdin) as { content?: string };
            return { ok: true, stdout: JSON.stringify({ content }) };
        }
    };
    const { state, page, pending, runTimer } = testWindow({ process: service });
    const get = (key: string): UiProps | undefined => control(page.render(), key);
    get("behavior")!.onPress!();
    await Promise.all(pending);
    fail = true;
    state.editor.SetText("after");
    runTimer(0.75);
    await Promise.all(pending);
    assert.equal(state.text, "after");
    assert.equal(get("retry-save")!.disabled, false);
    assert.doesNotMatch(JSON.stringify(page.render()), /private host error/);
    fail = false;
    get("retry-save")!.onPress!();
    await Promise.all(pending);
    assert.match(JSON.stringify(page.render()), /Guardado/);
});

test("Behavior autosaves the latest edit after a slow write without overlapping writes", async () => {
    interface SaveRequest {
        action: string;
        expected?: string;
        content?: string;
    }
    interface PendingWrite {
        request: SaveRequest;
        finish(): void;
    }
    const writes: PendingWrite[] = [];
    const service: ProcessService = {
        async RunAsync({ stdin }: ProcessRunRequest): Promise<ProcessRunResult> {
            assert.ok(stdin !== undefined);
            const request = JSON.parse(stdin) as SaveRequest;
            if (request.action === "read") return { ok: true, stdout: '{"content":"before"}' };
            return new Promise<ProcessRunResult>(resolve => writes.push({
                request,
                finish: () => resolve({ ok: true, stdout: JSON.stringify({ content: request.content }) })
            }));
        }
    };
    const { state, page, pending, runTimer } = testWindow({ process: service });
    control(page.render(), "behavior")!.onPress!();
    await Promise.all(pending);
    state.editor.SetText("first");
    runTimer(0.75);
    const firstSave = pending.at(-1);
    assert.ok(firstSave, "expected first save task");
    assert.equal(control(page.render(), "instructions")!.readOnly, false);
    state.editor.SetText("intermediate");
    const latest = "x".repeat(255 * 1024);
    state.editor.SetText(latest);
    runTimer(0.75);
    assert.equal(writes.length, 1);
    writes[0]!.finish();
    await firstSave;
    assert.equal(writes.length, 2);
    assert.equal(writes[1]!.request.expected, "first");
    assert.equal(writes[1]!.request.content, latest);
    writes[1]!.finish();
    const latestSave = pending.at(-1);
    assert.ok(latestSave, "expected second save task");
    await latestSave;
    assert.equal(state.text, latest);
    assert.match(JSON.stringify(page.render()), /Guardado/);
});
