'use client';

import { useRef, type PointerEvent } from 'react';

/** Finger signature as a small PNG data URL. */
export function SignaturePad({ onChange, label, clearLabel }: { onChange: (data: string | null) => void; label: string; clearLabel: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * 560, ((e.clientY - box.top) / box.height) * 180] as const;
  };
  const start = (e: PointerEvent<HTMLCanvasElement>) => {
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = e.currentTarget.getContext('2d')!;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#101b30';
    ctx.beginPath();
    ctx.moveTo(...point(e));
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext('2d')!;
    ctx.lineTo(...point(e));
    ctx.stroke();
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(canvas.current!.toDataURL('image/png'));
  };

  return (
    <div>
      <span className="label">{label}</span>
      <canvas ref={canvas} width={560} height={180} aria-label={label} role="img" className="aspect-[28/9] w-full touch-none border border-navy-900 bg-white" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      <button
        type="button"
        className="mt-1 text-sm underline underline-offset-4"
        onClick={() => {
          canvas.current!.getContext('2d')!.clearRect(0, 0, 560, 180);
          onChange(null);
        }}
      >
        {clearLabel}
      </button>
    </div>
  );
}
