import test = require("node:test");
import assert = require("node:assert/strict");
import { codexProcess, control, propsOf, testWindow } from "./support/desktop";
import type { UiProps } from "./support/desktop";

test("La misma ventana cambia idioma y tema sin volver a pedir las cuotas", async () => {
    const { state, bar, panels, page, pending } = testWindow();
    await Promise.all(pending);
    const draw = (): string => JSON.stringify([bar(), panels.go.render(), page.render()]);
    assert.match(draw(), /Semanal/);
    assert.match(draw(), /go-dark.svg/);
    assert.match(draw(), /41%/);
    state.lang = "ja";
    state.dark = false;
    assert.match(draw(), /週間/);
    assert.match(draw(), /go-light.svg/);
    assert.equal(state.calls, 1);
});

test("Las tarjetas de los tres proveedores son opacas y tienen borde en ambos temas", async () => {
    const responses: Record<string, unknown> = {
        "local:/api/integration": [{ id: "anthropic", connections: [{}] }],
        "local:/api/credential": [{ active: true, integrationID: "anthropic", value: { access: "fixture" } }],
        "local:/api/experimental/usage/limits": { go: { rolling: { percent: 0 } } }
    };
    const { state, panels, pending } = testWindow({
        preferences: { codex: true, claude: true },
        process: codexProcess({ type: "chatgpt", planType: "plus" }),
        http: {
            FetchAsync: async () => ({ ok: true, json: { five_hour: { utilization: 14 } } })
        },
        request: async (_method, requestPath) => ({
            ok: true,
            json: { data: responses[requestPath] }
        })
    });
    await Promise.all(pending);
    const themes: Array<[dark: boolean, fill: string]> = [
        [true, "#24242AFF"],
        [false, "#F6F6F9FF"]
    ];
    const ids = ["codex", "claude", "go"] as const;
    for (const [dark, fill] of themes) {
        state.dark = dark;
        for (const id of ids) {
            const props = propsOf(panels[id]!.render()!);
            assert.equal(props.fill, fill);
            assert.equal(props.opacity, undefined);
            assert.equal(props.border, "border-strong");
        }
    }
});

test("La barra oculta proveedores sin cuota confirmada y conserva la última lectura ante errores temporales", async () => {
    let go: { rolling: { percent: number } } | undefined = { rolling: { percent: 0 } };
    let unavailable = false;
    const { state, bar, panels, pending, runTimer } = testWindow({
        preferences: { codex: true, claude: true },
        process: codexProcess({ type: "apiKey" }),
        request: async (_method, requestPath) => requestPath === "local:/api/integration" ?
            { ok: true, json: { data: [] } } :
            { ok: !unavailable, json: { data: { go } } }
    });
    await Promise.all(pending);
    assert.equal(control(bar(), "usage-claude"), undefined);
    assert.equal(control(bar(), "usage-codex"), undefined);
    assert.match(control(bar(), "usage-go")!.label!, /0%/);
    control(bar(), "usage-go")!.onPress!();
    unavailable = true;
    await control(panels.go.render(), "refresh-go")!.onPress!();
    assert.match(control(bar(), "usage-go")!.label!, /0%/);
    assert.equal(state.popover?.id, "go");
    runTimer(0.65);

    state.time = 5000;
    unavailable = false;
    go = undefined;
    await control(panels.go.render(), "refresh-go")!.onPress!();
    assert.equal(control(bar(), "usage-go"), undefined);
    assert.equal(panels.go.render(), null);
    assert.equal(state.popover, null);

    runTimer(0.65);
    state.time += 300000;
    go = { rolling: { percent: 12 } };
    runTimer(30);
    await Promise.all(pending);
    assert.match(control(bar(), "usage-go")!.label!, /12%/);
});

test("El engranaje guarda el intervalo y la recarga manual gira aunque la consulta sea rápida", async () => {
    const { state, bar, panels, page, pending, runTimer } = testWindow();
    await Promise.all(pending);
    control(bar(), "usage-settings")!.onPress!();
    assert.equal(state.opened, page.id);
    assert.deepEqual(
        control(page.render(), "interval")!.options!.map(option => option.value),
        ["1", "5", "10", "15"]
    );
    control(page.render(), "interval")!.onChange!({ value: "10" });
    assert.ok(state.saved);
    assert.equal(state.saved.interval, 10);
    assert.equal(control(page.render(), "interval")!.value, "10");
    const refresh = (): UiProps | undefined => control(panels.go.render(), "refresh-go");
    assert.equal(refresh()!.icon, "usage-refresh");
    assert.equal(refresh()!.label, "Actualizar");
    await refresh()!.onPress!();
    assert.equal(refresh()!.icon, "usage-refresh-spinning");
    assert.equal(refresh()!.disabled, true);
    assert.equal(state.calls, 2);
    runTimer(0.65);
    assert.equal(refresh()!.icon, "usage-refresh");
    assert.equal(refresh()!.disabled, false);
});

test("Solo un turno local exitoso del proveedor habilitado refresca la cuota, con espera de 60 s", async () => {
    const { state, events, pending } = testWindow({ preferences: { afterReply: true } });
    await Promise.all(pending);
    const start = (providerID: string, serverId = "local"): unknown => events["session.step.started"].Fire({
        type: "session.step.started",
        serverId,
        data: { sessionID: "chat", model: { providerID } }
    });
    const end = (result = "succeeded", serverId = "local"): unknown => events["session.execution."].Fire({
        type: `session.execution.${result}`,
        serverId,
        data: { sessionID: "chat" }
    });
    state.time = 60000;
    start("opencode-go");
    assert.equal(state.calls, 1);
    await end("failed");
    await end();
    start("opencode-go", "remote");
    await end("succeeded", "remote");
    start("anthropic");
    await end();
    assert.equal(state.calls, 1);
    start("opencode-go");
    await end();
    assert.equal(state.calls, 2);
    start("opencode-go");
    await end();
    assert.equal(state.calls, 2);
});
