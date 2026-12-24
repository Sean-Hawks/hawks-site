import { renderer, type Frame, type Setup } from "./print-renderer";

let paint: ReturnType<typeof renderer>;
self.onmessage = ({ data }: MessageEvent<Setup | Frame>) => {
  if ("canvas" in data) {
    paint = renderer(data.canvas, data.scene, data.sheet);
    return;
  }
  paint(data);
  self.postMessage("drawn");
};
