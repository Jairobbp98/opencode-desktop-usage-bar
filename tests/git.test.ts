import test = require("node:test");
import assert = require("node:assert/strict");
import {
    childrenOf,
    control,
    propsOf,
    requireNode,
    testWindow
} from "./support/desktop";
import type { SessionRoute } from "./support/desktop";
import { loadRepositoryModule } from "./support/gui";
import type { GitModule, ServerGitClient } from "./support/gui";
import type {
    ProcessRunner,
    ProcessRunRequest,
    ProcessRunResult,
    WorkspaceService
} from "./support/contracts";

const git = loadRepositoryModule<GitModule>("gui/tools/usage-bottom-bar/git.js");
const { localGit, localRepositories, serverGit } = git;

test("Git interpreta estado, detecta el remoto de la rama y omite credenciales", async () => {
    const oid = "abc0123456".repeat(4);
    const response: Record<string, string> = {
        "rev-parse": "E:/Dev/repo\n",
        status: `# branch.oid ${oid}\0# branch.head feature/pagos\0# branch.upstream upstream/feature/pagos\0? nuevo.txt\0`,
        config: "remote.origin.url git@github.com:org/repo.git\nremote.upstream.url https://token@github.com/org/repo.git?secret=abc\n",
        log: "Corrige el fondo del panel Git\r\n"
    };
    const process: ProcessRunner = {
        async RunAsync({ args }) {
            if (args[3] === "log") assert.deepEqual(args.slice(-2), [oid, "--"]);
            return { ok: true, stdout: response[args[3] ?? ""] };
        }
    };
    const info = await localGit(process, "E:/Dev/repo");
    assert.deepEqual(info, {
        name: "repo",
        branch: "feature/pagos",
        commit: "abc01234",
        commitSubject: "Corrige el fondo del panel Git",
        dirty: true,
        remote: "upstream · https://github.com/org/repo.git"
    });
    assert.equal(await localGit({ RunAsync: async () => ({ ok: false }) }, "E:/Dev/test"), null);
});

test("Git adapta el último commit al ancho y conserva el título completo en el panel", async () => {
    let branch = "main";
    let oid = "a".repeat(40);
    let subject: string | undefined = "Primer commit";
    const location: SessionRoute = { serverId: "local", directory: "E:/Dev/repo" };
    const process: ProcessRunner = {
        async RunAsync({ args }) {
            const output: Record<string, string | undefined> = {
                "rev-parse": `${location.directory}\n`,
                status: `# branch.oid ${oid}\0# branch.head ${branch}\0`,
                config: "",
                log: subject
            };
            if (args[3] === "log") assert.notEqual(oid, "(initial)");
            const stdout = output[args[3] ?? ""];
            return { ok: stdout != null, stdout };
        }
    };
    const window = testWindow({ process });
    await window.route(location);
    const visible = (width: number): string => {
        const barChildren = childrenOf(window.bar(width));
        const gitRow = requireNode(barChildren[0]);
        const gitChildren = childrenOf(gitRow);
        const gitButton = requireNode(gitChildren[0]);
        return JSON.stringify(childrenOf(gitButton));
    };
    assert.match(visible(600), /aaaaaaaa.*Primer commit/);
    assert.match(visible(380), /aaaaaaaa/);
    assert.doesNotMatch(visible(380), /Primer commit/);
    assert.doesNotMatch(visible(260), /aaaaaaaa|Primer commit/);

    oid = "b".repeat(40);
    subject = "Nuevo commit";
    await window.route(location);
    assert.match(visible(600), /bbbbbbbb.*Nuevo commit/);
    branch = "feature";
    oid = "c".repeat(64);
    subject = "Título de otra rama";
    await window.route(location);
    assert.match(visible(600), /feature.*cccccccc.*Título de otra rama/);
    assert.match(JSON.stringify(window.panels.git.render()), /Último commit · cccccccc.*Título de otra rama/);

    subject = undefined;
    await window.route(location);
    assert.match(visible(600), /feature.*cccccccc/);
    assert.doesNotMatch(visible(600), /Título de otra rama/);
    oid = "(initial)";
    await window.route(location);
    assert.match(visible(600), /feature/);
    assert.doesNotMatch(JSON.stringify(window.panels.git.render()), /Último commit|\(initial/);
});

test("Git remoto consulta la ubicación de la sesión y no usa procesos locales", async () => {
    const paths: string[] = [];
    const server: ServerGitClient = {
        EncodeUri: encodeURIComponent,
        async RequestAsync(_method, requestPath, _body, options) {
            paths.push(requestPath);
            assert.equal(options.server, "remote");
            return {
                ok: true,
                json: {
                    data: paths.length === 1 ? { provider: "git", branch: { current: "main" } } : []
                }
            };
        }
    };
    const info = await serverGit(server, { serverId: "remote", directory: "/dev/some repo" });
    assert.deepEqual(paths, [
        "/api/vcs?location%5Bdirectory%5D=%2Fdev%2Fsome%20repo",
        "/api/vcs/status?location%5Bdirectory%5D=%2Fdev%2Fsome%20repo"
    ]);
    assert.deepEqual(info, { name: "some repo", branch: "main", dirty: false });
});

test("Una carpeta contenedora agrupa solo repositorios de primer nivel", async () => {
    const directory = "E:/Dev/proyecto";
    const names = ["api", "docs", "jobs", "web"];
    const roots = new Map<string, string>(
        names.map((name): [string, string] => [`${directory}/${name}`, name])
    );
    const nested = `${directory}/api/otro`;
    roots.set(nested, "otro");
    const operations: Array<string | undefined> = [];
    const process: ProcessRunner = {
        async RunAsync({ cwd, args }: ProcessRunRequest): Promise<ProcessRunResult> {
            operations.push(cwd);
            if (cwd === undefined) return { ok: false };
            const name = roots.get(cwd);
            if (!name) return { ok: false };
            const output: Record<string, string> = {
                "rev-parse": `${cwd}\n`,
                status: `# branch.oid ${name === "web" ? "d".repeat(40) : "(initial)"}\0# branch.head ${name}-main\0${name === "api" ? "? nuevo.txt\0" : ""}`,
                config: `remote.origin.url https://example.test/${name}.git`,
                log: `Último cambio de ${name}`
            };
            return { ok: true, stdout: output[args[3] ?? ""] };
        }
    };
    const workspace: WorkspaceService = {
        async ListDirAsync(path) {
            assert.equal(path, directory);
            return [...names.map(name => ({ name, isDir: true })), { name: "README.md", isDir: false }];
        },
        async StatAsync(path) {
            assert.match(path, /\/proyecto\/[^/]+\/\.git$/);
            return { exists: roots.has(path.slice(0, -5)), isDir: !path.includes("/web/") };
        }
    };
    const window = testWindow({ process, workspace });
    await window.route({ serverId: "local", directory });
    const gitControl = control(window.bar(), "usage-git");
    assert.ok(gitControl);
    assert.equal(gitControl.label, "Git · 4 repos");
    assert.doesNotMatch(JSON.stringify(window.bar()), /api-main|web-main/);
    gitControl.onPress!();
    assert.equal(window.state.popover?.id, "git");
    const panel = window.panels.git.render();
    assert.ok(panel);
    const panelProps = propsOf(panel);
    assert.equal(panelProps.fill, "#24242AFF");
    assert.equal(panelProps.opacity, undefined);
    assert.match(control(panel, "git-repo-api")!.label!, /api-main.*Cambios sin confirmar/);
    assert.match(control(panel, "git-repo-web")!.label!, /web-main.*Sin cambios pendientes/);
    control(panel, "git-repo-web")!.onPress!();
    const popover = window.state.popover;
    assert.ok(popover);
    const details = window.panels["git-details"].render({}, popover);
    assert.ok(details);
    const detailProps = propsOf(details);
    assert.equal(detailProps.fill, panelProps.fill);
    assert.equal(detailProps.opacity, undefined);
    assert.equal(detailProps.maxW, window.panels["git-details"].width);
    assert.match(JSON.stringify(details), /https:\/\/example\.test\/web\.git/);
    assert.match(JSON.stringify(details), /Último commit · dddddddd.*Último cambio de web/);
    window.state.dark = false;
    assert.equal(propsOf(window.panels.git.render()!).fill, "#F6F6F9FF");
    const detailsPopover = window.state.popover;
    assert.ok(detailsPopover);
    assert.equal(propsOf(window.panels["git-details"].render({}, detailsPopover)!).fill, "#F6F6F9FF");
    control(details, "git-back")!.onPress!();
    assert.equal(window.state.popover?.id, "git");
    assert.ok(!operations.includes(nested));

    const api = `${directory}/api`;
    assert.deepEqual((await localRepositories(process, workspace, api)).map(repo => repo.name), ["api"]);
    roots.delete(`${directory}/docs`);
    roots.delete(`${directory}/jobs`);
    roots.delete(`${directory}/web`);
    await window.route({ serverId: "local", directory });
    assert.equal(control(window.bar(), "usage-git")!.label, "Git · api-main · Cambios sin confirmar");
    assert.equal(propsOf(window.panels.git.render()!).fill, "#F6F6F9FF");
    roots.delete(api);
    await window.route({ serverId: "local", directory });
    assert.equal(control(window.bar(), "usage-git"), undefined);
    assert.equal(window.state.popover, null);
});
