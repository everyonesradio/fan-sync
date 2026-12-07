// ** Third-Party Imports
import { getStroke } from "perfect-freehand";

export type Point = [number, number, number];

/** Signature viewBox. Strokes are stored in these units. */
export const SIG_W = 300;
export const SIG_H = 90;

/** perfect-freehand outline → closed SVG path (quadratic smoothing). */
export function strokeToPath(points: Point[], size = 4.2) {
  const outline = getStroke(points, {
    size,
    thinning: 0.6,
    smoothing: 0.55,
    streamline: 0.45,
    simulatePressure: points.every((p) => p[2] === 0.5),
  });
  if (outline.length < 2) return "";

  const f = (n: number) => n.toFixed(1);
  let d = `M${f(outline[0][0])} ${f(outline[0][1])}Q`;
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    d += `${f(x0)} ${f(y0)} ${f((x0 + x1) / 2)} ${f((y0 + y1) / 2)} `;
  }
  return `${d.trim()}Z`;
}
