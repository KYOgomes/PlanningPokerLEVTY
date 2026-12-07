"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconX } from "./Icons";

// Pilha de modais abertos: o Esc fecha só o de cima
const stack: number[] = [];
let nextId = 1;

export function Modal({
  open,
  onClose,
  title,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const id = nextId++;
    stack.push(id);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stack[stack.length - 1] === id && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  // Portal no <body>: se o modal for aberto de dentro de um elemento com
  // backdrop-blur/transform (ex.: o cabeçalho), o "fixed" ficaria preso nele.
  return createPortal(
    <div
      className="animate-fade fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/70 p-4 pt-[8vh] backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`animate-pop panel w-full ${width} bg-navy-900 p-6 shadow-2xl shadow-black/50`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <button className="icon-btn h-8 w-8" onClick={onClose} aria-label="Fechar">
            <IconX size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
