"use client";

import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";

const FRAME = 240; // tamanho do quadro de recorte na tela
const OUT = 256; // tamanho final da foto salva

/** Recorte circular: arraste para posicionar, zoom pelo controle ou pela rodinha do mouse. */
export function AvatarCropper({
  src,
  onCancel,
  onDone,
}: {
  src: string;
  onCancel: () => void;
  onDone: (dataUrl: string) => void;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => () => URL.revokeObjectURL(src), [src]);

  const base = natural ? FRAME / Math.min(natural.w, natural.h) : 1;
  const dispW = natural ? natural.w * base * zoom : FRAME;
  const dispH = natural ? natural.h * base * zoom : FRAME;

  const clamp = (o: { x: number; y: number }, w = dispW, h = dispH) => ({
    x: Math.max(-(w - FRAME) / 2, Math.min((w - FRAME) / 2, o.x)),
    y: Math.max(-(h - FRAME) / 2, Math.min((h - FRAME) / 2, o.y)),
  });

  const applyZoom = (z: number) => {
    const nz = Math.max(1, Math.min(4, z));
    setZoom(nz);
    if (natural) setOffset((o) => clamp(o, natural.w * base * nz, natural.h * base * nz));
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    setOffset(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }));
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => applyZoom(zoom - e.deltaY * 0.0015);

  function confirm() {
    const img = imgRef.current;
    if (!img || !natural) return;
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext("2d")!;
    const k = OUT / FRAME;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      (FRAME / 2 + offset.x - dispW / 2) * k,
      (FRAME / 2 + offset.y - dispH / 2) * k,
      dispW * k,
      dispH * k,
    );
    onDone(canvas.toDataURL("image/jpeg", 0.85));
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div
        className="relative cursor-grab touch-none overflow-hidden rounded-2xl bg-navy-950 active:cursor-grabbing"
        style={{ width: FRAME, height: FRAME }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onWheel={onWheel}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem local (blob) */}
        <img
          ref={imgRef}
          src={src}
          alt="Prévia da foto"
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="pointer-events-none absolute max-w-none select-none"
          style={{
            width: dispW,
            height: dispH,
            left: FRAME / 2 + offset.x - dispW / 2,
            top: FRAME / 2 + offset.y - dispH / 2,
            opacity: natural ? 1 : 0,
          }}
        />
        {/* máscara: escurece fora do círculo */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ boxShadow: "0 0 0 999px rgb(1 6 26 / .65)", outline: "2px solid rgb(166 200 255 / .8)" }}
        />
      </div>

      <div className="flex w-full max-w-xs items-center gap-3">
        <span className="text-sm text-slate-400">−</span>
        <input
          type="range"
          min={1}
          max={4}
          step={0.01}
          value={zoom}
          onChange={(e) => applyZoom(Number(e.target.value))}
          className="flex-1 accent-levty-400"
          aria-label="Zoom"
        />
        <span className="text-sm text-slate-400">+</span>
      </div>
      <p className="-mt-3 text-xs text-slate-500">Arraste a foto para posicionar · use o controle para dar zoom</p>

      <div className="flex gap-2">
        <button className="btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button className="btn-primary" onClick={confirm} disabled={!natural}>
          Usar esta foto
        </button>
      </div>
    </div>
  );
}
