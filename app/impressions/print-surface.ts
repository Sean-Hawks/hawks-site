import { renderer, type Frame, type Scene, type Setup } from "./print-renderer";

// Keep at most one frame in flight. While the worker paints, newer input
// replaces the pending frame instead of building up a queue on fast scrolls.
export function printSurface(
  host: HTMLElement,
  options: Scene & { sheet: HTMLCanvasElement },
  ready?: () => void,
) {
  const { sheet, ...scene } = options;
  let worker: Worker | undefined;
  let local: ReturnType<typeof renderer> | undefined;
  let latest: Frame | undefined;
  let sent: Frame | undefined;
  let busy = true,
    disposed = false,
    visible = false;
  let lastPixels: Uint8ClampedArray | undefined;
  function canvas() {
    const element = document.createElement("canvas");
    host.replaceChildren(element);
    return element;
  }
  function onDrawn() {
    if (disposed) return;
    if (!visible) {
      visible = true;
      ready?.();
    }
    busy = false;
    send();
  }
  function send() {
    if (disposed || busy || !latest || latest === sent) return;
    sent = latest;
    if (local) {
      local(sent);
      if (!visible) onDrawn();
    } else if (worker) {
      busy = true;
      try {
        if (sent.kind === "opening" && sent.pixels) {
          // Only clone the full 144x144 sample once per plate.
          worker.postMessage(lastPixels === sent.pixels ? { ...sent, pixels: undefined } : sent);
          lastPixels = sent.pixels;
        } else worker.postMessage(sent);
      } catch {
        fallback();
      }
    }
  }
  function fallback() {
    if (disposed || local) return;
    worker?.terminate();
    worker = undefined;
    local = renderer(canvas(), scene, sheet);
    sent = undefined;
    busy = false;
    send();
  }
  async function start() {
    if (
      !HTMLCanvasElement.prototype.transferControlToOffscreen ||
      !window.createImageBitmap ||
      !window.Worker
    ) {
      fallback();
      return;
    }
    try {
      worker = new Worker(new URL("./print.worker.ts", import.meta.url));
      worker.onerror = fallback;
      worker.onmessage = onDrawn;
      const bitmap = await createImageBitmap(sheet);
      if (disposed || !worker) {
        bitmap.close();
        return;
      }
      const target = canvas().transferControlToOffscreen();
      const setup: Setup = { canvas: target, scene, sheet: bitmap };
      worker.postMessage(setup, [target, bitmap]);
      busy = false;
      send();
    } catch {
      fallback();
    }
  }
  void start();
  return {
    draw(frame: Frame) {
      latest = frame;
      send();
    },
    dispose() {
      disposed = true;
      worker?.terminate();
      host.replaceChildren();
    },
  };
}
