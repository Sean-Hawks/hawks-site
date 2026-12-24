import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = new URL("../app/impressions/print-surface.ts", import.meta.url);
const code = ts.transpileModule(
  readFileSync(source, "utf8").replace("import.meta.url", JSON.stringify(source)),
  {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  },
).outputText;

function harness() {
  const messages = [],
    local = [];
  let ready = 0;
  const workers = [];
  class Worker {
    constructor() {
      workers.push(this);
    }
    postMessage(data) {
      messages.push(data);
    }
    terminate() {
      this.stopped = true;
    }
  }
  class Canvas {
    transferControlToOffscreen() {
      return {};
    }
  }
  const exports = {};
  const createImageBitmap = async () => ({ close() {} });
  vm.runInNewContext(code, {
    exports,
    require: () => ({ renderer: () => (frame) => local.push(frame) }),
    URL,
    Worker,
    HTMLCanvasElement: Canvas,
    document: { createElement: () => new Canvas() },
    createImageBitmap,
    window: { Worker, createImageBitmap },
  });
  const surface = exports.printSurface(
    { replaceChildren() {} },
    { kind: "opening", sheet: {} },
    () => ready++,
  );
  return { surface, worker: workers[0], messages, local, ready: () => ready };
}

test("fast scroll keeps only the latest pending frame and transfers a sample once", async () => {
  const { surface, worker, messages, ready } = harness();
  const pixels = new Uint8ClampedArray(4);
  const draw = (exit) => surface.draw({ kind: "opening", exit, pixels });
  draw(0);
  await new Promise((resolve) => setImmediate(resolve));
  draw(0.1);
  draw(0.3);
  draw(0.7);
  assert.equal(messages.length, 2);
  assert.equal(messages[1].pixels, pixels);
  worker.onmessage();
  assert.equal(messages[2].exit, 0.7);
  assert.equal(messages[2].pixels, undefined);
  draw(0.5);
  worker.onmessage();
  assert.equal(messages[3].exit, 0.5);
  assert.equal(ready(), 1);
  surface.dispose();
  assert.ok(worker.stopped);
});

test("a worker failure redraws the latest frame locally and disposal drops late events", async () => {
  const { surface, worker, local, ready } = harness();
  await new Promise((resolve) => setImmediate(resolve));
  surface.draw({ exit: 0.1 });
  surface.draw({ exit: 0.2 });
  worker.onerror();
  surface.draw({ exit: 0.3 });
  assert.deepEqual(
    local.map((f) => f.exit),
    [0.2, 0.3],
  );
  surface.dispose();
  worker.onmessage();
  assert.equal(ready(), 1);
});
