// ** React/Next.js Imports
import React, { useRef, useState } from "react";

// ** Local Imports
import { SIG_H, SIG_W, strokeToPath, type Point } from "./signature";

type Props = {
  value?: string | null;
  onChange: (path: string) => void;
};

/**
 * Sign directly on the card. Pointer events (mouse, pen with pressure, finger),
 * smoothed into ink with perfect-freehand and stored as SVG path data.
 */
export const SignaturePad = ({ value, onChange }: Props) => {
  const ref = useRef<SVGSVGElement>(null);
  const [done, setDone] = useState<string[]>(value ? [value] : []);
  const [current, setCurrent] = useState<Point[] | null>(null);

  const toPoint = (e: React.PointerEvent): Point => {
    if (!ref.current) throw new Error("Signature pad is not mounted");
    const rect = ref.current.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * SIG_W,
      ((e.clientY - rect.top) / rect.height) * SIG_H,
      e.pointerType === "pen" ? e.pressure : 0.5,
    ];
  };

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setCurrent([toPoint(e)]);
  };

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!current) return;
    setCurrent([...current, toPoint(e)]);
  };

  const onUp = () => {
    if (!current) return;
    const path = strokeToPath(
      current.length === 1 ? [...current, current[0]] : current
    );
    const next = path ? [...done, path] : done;
    setDone(next);
    setCurrent(null);
    onChange(next.join(" "));
  };

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${SIG_W} ${SIG_H}`}
      className='absolute inset-0 h-full w-full cursor-crosshair touch-none'
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClick={(e) => e.stopPropagation()}
      role='img'
      aria-label='Signature pad. Draw your signature here.'
    >
      <rect width={SIG_W} height={SIG_H} fill='transparent' />
      {done.map((d, i) => (
        <path key={i} d={d} fill='currentColor' />
      ))}
      {current && <path d={strokeToPath(current)} fill='currentColor' />}
      {done.length === 0 && !current && (
        <text
          x={SIG_W / 2}
          y={SIG_H / 2 + 6}
          textAnchor='middle'
          className='animate-pulse fill-current font-mono text-[14px] uppercase tracking-[0.2em] opacity-40'
        >
          Sign here
        </text>
      )}
    </svg>
  );
};
