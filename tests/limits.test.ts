import test = require("node:test");
import assert = require("node:assert/strict");
import { loadRepositoryModule } from "./support/gui";
import type { DurationI18n, LimitsModule } from "./support/gui";

const limits = loadRepositoryModule<LimitsModule>("gui/tools/usage-bottom-bar/limits.js");

test("Codex: ventanas de 5 horas y semana, segundos a milisegundos", () => {
    const rows = limits.codex({
        rateLimits: {
            primary: { usedPercent: 11, resetsAt: 1800000000, windowDurationMins: 300 },
            secondary: { usedPercent: 83, windowDurationMins: 10080 }
        }
    });
    assert.deepEqual(rows.map(row => row.label), ["five", "weekly"]);
    assert.equal(rows[0]!.reset, 1800000000000);
});

test("Claude: omite datos nulos, distingue cero y fecha ISO", () => {
    const rows = limits.claude({
        five_hour: { utilization: null },
        seven_day: { utilization: 0, resets_at: "2030-01-01T00:00:00Z" }
    });
    assert.deepEqual(rows, [{ label: "weekly", used: 0, reset: 1893456000000 }]);
});

test("Go: sin cuota no se presenta como 0%", () => {
    assert.throws(() => limits.go({}));
    assert.equal(limits.go({
        go: {
            rolling: { percent: 0 },
            weekly: { percent: 4 },
            monthly: { percent: 6 }
        }
    }).length, 3);
});

test("Malformed quota windows do not hide valid usage or fabricate resets", () => {
    assert.deepEqual(limits.codex({rateLimits: {
        primary: {usedPercent: "12"},
        secondary: {usedPercent: 0, resetsAt: {}}
    }}), [{label:"weekly", used:0, reset:null}]);
    assert.throws(() => limits.go({go: {monthly: {percent: "0"}}}), /error/);
});

test("Indicadores semánticos y reinicios", () => {
    assert.deepEqual(
        [0, 60, 80, 95].map(value => limits.color(value)),
        ["status-success", "status-warning", "status-danger", "status-danger-strong"]
    );
    const intl: DurationI18n<[string, Record<string, string>]> = {
        T: (key, args) => [key, args ?? {}],
        Number: String
    };
    assert.deepEqual(limits.duration(61, intl), ["hours", { hours: "1", minutes: "1", days: "0" }]);
    assert.equal(limits.duration(-1, intl)[0], "now");
});
