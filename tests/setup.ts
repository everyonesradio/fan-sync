// jsdom has no canvas. The 3D card checks for WebGL on mount; answer "none" so
// it keeps the 2D card in tests instead of logging "Not implemented".
if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.getContext = (() =>
    null) as typeof HTMLCanvasElement.prototype.getContext;
}
