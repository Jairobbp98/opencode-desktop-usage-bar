import test = require("node:test");
import assert = require("node:assert/strict");
import { codexProcess } from "./support/desktop";
import type { CodexAccount } from "./support/desktop";
import { loadRepositoryModule } from "./support/gui";
import type { ProvidersFactory } from "./support/gui";

const providers = loadRepositoryModule<ProvidersFactory>("gui/tools/usage-bottom-bar/providers.js");

test("Claude desconectado: sin consulta de credenciales ni tráfico externo", async () => {
    const paths: string[] = [];
    const api = providers({
        GetService: () => ({
            RequestAsync: async (_method: string, requestPath: string) => {
                paths.push(requestPath);
                return { ok: true, json: { data: [{ id: "anthropic", connections: [] }] } };
            }
        })
    });
    await assert.rejects(api.claude(), /connect/);
    assert.deepEqual(paths, ["local:/api/integration"]);
});

test("Claude rejects a malformed credential without sending an HTTP request", async () => {
    const paths: string[] = [];
    const api = providers({
        GetService(name: string) {
            if (name === "Http") return { FetchAsync: () => assert.fail("Unexpected HTTP request") };
            assert.equal(name, "Server");
            return {
                async RequestAsync(_method: string, path: string) {
                    paths.push(path);
                    const data = path.endsWith("/integration")
                        ? [{ id: "anthropic", connections: [{}] }]
                        : [{ active: true, integrationID: "anthropic", value: { access: 42 } }];
                    return { ok: true, json: { data } };
                }
            };
        }
    });
    await assert.rejects(api.claude(), /connect/);
    assert.deepEqual(paths, ["local:/api/integration", "local:/api/credential"]);
});

test("Codex: confirma el plan activo, procesa salida dividida y termina el proceso", async () => {
    const process = codexProcess({ type: "chatgpt", planType: "plus" });
    const api = providers({ GetService: () => process });
    assert.equal((await api.codex())[0]!.used, 21);
    assert.ok(process.stopped());
});

test("Codex no consulta cuotas sin una suscripción", async () => {
    const accounts: Array<CodexAccount | null> = [
        null,
        { type: "apiKey" },
        { type: "chatgpt", planType: "free" }
    ];
    for (const account of accounts) {
        const process = codexProcess(account);
        await assert.rejects(providers({ GetService: () => process }).codex(), /connect/);
        assert.ok(process.stopped());
    }
});
