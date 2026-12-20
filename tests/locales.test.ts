import test = require("node:test");
import assert = require("node:assert/strict");
import * as fs from "node:fs";
import * as path from "node:path";
import { readLocaleFile, repositoryRoot } from "./support/gui";

test("Todos los catálogos conservan las claves base y las variables; las nuevas admiten inglés de reserva", () => {
    const files = fs.readdirSync(path.join(repositoryRoot, "gui", "locales"));
    const en = readLocaleFile("en.json");
    const baseKeys = Object.keys(readLocaleFile("ja.json"));
    assert.equal(files.length, 63);
    for (const file of files) {
        const locale = readLocaleFile(file);
        for (const key of baseKeys)
            assert.ok(Object.hasOwn(locale, key), `${file} ${key}`);
        for (const key in locale) {
            assert.ok(Object.hasOwn(en, key), `${file} ${key}`);
            const vars = (text: string): string[] => (text.match(/\{\{\w+\}\}/g) ?? []).sort();
            assert.deepEqual(vars(locale[key]!), vars(en[key]!), `${file} ${key}`);
        }
    }
});
