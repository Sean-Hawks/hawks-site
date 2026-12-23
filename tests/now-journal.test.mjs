import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const code = ts.transpileModule(
  fs.readFileSync(new URL("../app/now/journal-note.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;
const exports = {};
vm.runInNewContext(code, { exports });
const { journalNote } = exports;
test("Now sends only the date, title and link identifier for a Talk", () => {
  const note = { id: "note", date: "2026-01-01", title: "A note" };
  const result = journalNote({ ...note, desc: "Body text", subtitle: "Subtitle", banner: "/example.jpg" });
  assert.deepEqual({ ...result }, note);
});
