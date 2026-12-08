/* eslint-disable @next/next/no-img-element */

// ** React/Next.js Imports
import React, { useCallback, useEffect, useRef, useState } from "react";

// ** Third-Party Imports
import { Check, Minus, Plus } from "lucide-react";

/** Side of the square JPEG we send. The server stores 800px, so this is plenty. */
const OUT = 1024;
const MAX_ZOOM = 4;

type Pan = { x: number; y: number };

/**
 * Square crop with drag to move and a zoom slider. The result is a small
 * JPEG, so a 20 MB phone photo uploads as a few hundred KB, and re-encoding on
 * a canvas drops the location data before it leaves the phone.
 */
export const PhotoCropper = ({
  src,
  onDone,
  onCancel,
}: {
  src: string;
  onDone: (file: File) => void;
  onCancel: () => void;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; pan: Pan } | null>(
    null
  );
  const [size, setSize] = useState(0);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Displayed image size at this zoom: always covers the square.
  const base = natural && size ? size / Math.min(natural.w, natural.h) : 0;
  const dw = natural ? natural.w * base * zoom : 0;
  const dh = natural ? natural.h * base * zoom : 0;

  const clamp = useCallback(
    (p: Pan, w = dw, h = dh): Pan => ({
      x: Math.max(-(w - size) / 2, Math.min((w - size) / 2, p.x)),
      y: Math.max(-(h - size) / 2, Math.min((h - size) / 2, p.y)),
    }),
    [dw, dh, size]
  );

  const setZoomTo = (z: number) => {
    const next = Math.max(1, Math.min(MAX_ZOOM, z));
    if (!natural) return setZoom(next);
    const w = natural.w * base * next;
    const h = natural.h * base * next;
    // Keep the same point under the center while zooming.
    setPan((p) =>
      clamp({ x: (p.x * next) / zoom, y: (p.y * next) / zoom }, w, h)
    );
    setZoom(next);
  };

  const done = () => {
    const el = img.current;
    if (!el || !natural || !size) return;
    setBusy(true);
    const k = OUT / size;
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return setBusy(false);
    ctx.drawImage(
      el,
      OUT / 2 + pan.x * k - (dw * k) / 2,
      OUT / 2 + pan.y * k - (dh * k) / 2,
      dw * k,
      dh * k
    );
    canvas.toBlob(
      (blob) => {
        setBusy(false);
        if (blob) onDone(new File([blob], "photo.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.88
    );
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = 12;
    const moves: Record<string, Pan> = {
      ArrowLeft: { x: step, y: 0 },
      ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    if (moves[e.key]) {
      e.preventDefault();
      setPan((p) =>
        clamp({ x: p.x + moves[e.key].x, y: p.y + moves[e.key].y })
      );
    } else if (e.key === "+" || e.key === "=") setZoomTo(zoom + 0.2);
    else if (e.key === "-") setZoomTo(zoom - 0.2);
  };

  return (
    <div>
      {/* A custom drag & keyboard widget: role=application is the ARIA pattern for it. */}
      {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
      <div
        ref={box}
        tabIndex={0}
        role='application'
        aria-label='Crop your photo. Drag or use the arrow keys to move it, plus and minus to zoom.'
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, pan };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d?.id !== e.pointerId) return;
          setPan(
            clamp({
              x: d.pan.x + e.clientX - d.x,
              y: d.pan.y + e.clientY - d.y,
            })
          );
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => setZoomTo(zoom - e.deltaY * 0.002)}
        className='relative mx-auto aspect-square w-full max-w-[320px] cursor-grab touch-none overflow-hidden rounded-2xl bg-carbon outline-none focus-visible:ring-2 focus-visible:ring-volt active:cursor-grabbing'
      >
        {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
        <img
          ref={img}
          src={src}
          alt=''
          draggable={false}
          onLoad={(e) =>
            setNatural({
              w: e.currentTarget.naturalWidth,
              h: e.currentTarget.naturalHeight,
            })
          }
          className='absolute left-1/2 top-1/2 max-w-none select-none'
          style={{
            width: dw || "100%",
            height: dh || "auto",
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px)`,
          }}
        />
        {/* Thirds, to help center a face. */}
        <div
          aria-hidden
          className='pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3'
        >
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className='border border-bone/10' />
          ))}
        </div>
      </div>

      <div className='mx-auto mt-4 flex max-w-[320px] items-center gap-3'>
        <button
          type='button'
          className='btn-ghost h-11 w-11 shrink-0 p-0'
          onClick={() => setZoomTo(zoom - 0.25)}
          aria-label='Zoom out'
        >
          <Minus className='h-4 w-4' />
        </button>
        <input
          type='range'
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoomTo(Number(e.target.value))}
          aria-label='Zoom'
          className='h-11 flex-1 accent-[var(--fs-volt)]'
        />
        <button
          type='button'
          className='btn-ghost h-11 w-11 shrink-0 p-0'
          onClick={() => setZoomTo(zoom + 0.25)}
          aria-label='Zoom in'
        >
          <Plus className='h-4 w-4' />
        </button>
      </div>

      <div className='mt-4 flex justify-center gap-3'>
        <button type='button' className='btn-ghost' onClick={onCancel}>
          Cancel
        </button>
        <button
          type='button'
          className='btn-primary'
          onClick={done}
          disabled={!natural || busy}
        >
          <Check className='h-4 w-4' /> Use this crop
        </button>
      </div>
    </div>
  );
};
