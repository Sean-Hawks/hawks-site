import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
function load(name) {
  const url = new URL(`../app/lib/${name}.ts`, import.meta.url);
  const code = ts.transpileModule(fs.readFileSync(url, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {}, require = createRequire(url);
  vm.runInNewContext(code, { exports, require: id => id.startsWith('./') ? load(id.slice(2)) : require(id) });
  return exports;
}
const { printLayers } = load('print');

test('the opening translates metrics and units without changing the artwork or the regular legend', () => {
  const day = {
    date: '2026-01-01',
    metrics: { steps: 1234, sleep: 65, napOnly: true, focusSeconds: 612, sessions: 1 },
    groups: [
      { label: '音樂練習', count: 2, timed: 1, minutes: 35, approximate: true },
      { label: '其他活動', count: 2, timed: 0, minutes: 0, approximate: false },
    ],
  };
  const local = printLayers(day);
  const intro = printLayers(day, 'en');
  assert.deepEqual(Array.from(intro, row => [row.label, row.value]), [
    ['Walking', '1,234 steps'], ['Nap', '1h 5m'], ['Focus', '10m 12s'],
    ['Music practice', '~35m'], ['Music practice', '1 entry'], ['Other activities', '2 entries'],
  ]);
  assert.equal(local[0].value, '1,234 步');
  assert.equal(local[1].label, '小睡');
  const shapes = rows => rows.map(({ ink, petals, turns, marks }) => [ink, petals, turns, marks]);
  assert.deepEqual(shapes(intro), shapes(local));
});

test('new activity categories and zero durations still produce English rows', () => {
  const day = {
    date: '2026-01-01',
    metrics: { steps: 1, sleep: 0, sessions: 0 },
    groups: [{ label: '新類別', count: 1, timed: 1, minutes: 0, approximate: false }],
  };
  const intro = printLayers(day, 'en');
  assert.doesNotMatch(JSON.stringify(intro), /\p{Script=Han}/u);
  assert.equal(intro[0].value, '1 step');
  assert.equal(intro[1].label, 'Sleep');
  assert.equal(intro[2].value, '0m');
});

test("the public print uses catalog totals with English opening labels and bounded geometry", () => {
  const day = {date:"2026-01-02",groups:[],catalog:{talks:25,posts:12,anime:121,games:5,movies:0,artists:2}};
  const intro = printLayers(day,"en");
  assert.deepEqual(Array.from(intro, layer=>layer.label),["Talks","Posts","Anime","Games","Artists"]);
  assert.equal(intro[2].value,"121");
  assert.ok(intro.every(layer=>layer.turns<=48));
  assert.equal(printLayers(day)[0].label,"近況");
});
