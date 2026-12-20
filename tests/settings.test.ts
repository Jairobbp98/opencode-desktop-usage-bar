import test = require("node:test");
import assert = require("node:assert/strict");
import { control, testWindow } from "./support/desktop";
import type { UiProps } from "./support/desktop";

test("Settings preserve old preferences and hide dependent options", () => {
    const { page, state } = testWindow({ preferences: { threshold: 95, remaining: true, interval: 15 } });
    const get = (key: string): UiProps | undefined => control(page.render(), key);
    assert.equal(get("remaining")!.value, "true");
    assert.ok(!get("threshold"));
    get("alerts")!.onChange!({ checked: true });
    assert.equal(get("threshold")!.value, "95");
    get("remaining")!.onChange!({ value: "false" });
    assert.ok(state.saved);
    assert.equal(state.saved.remaining, false);
    get("visible")!.onChange!({ checked: false });
    assert.ok(!get("interval"));
    assert.ok(get("behavior"));
    get("visible")!.onChange!({ checked: true });
    assert.equal(get("interval")!.value, "15");
});
