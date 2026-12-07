"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { IconX } from "../ui/Icons";

export type Toast = {
  id: number;
  title: string;
  body?: string;
  icon?: ReactNode;
  action?: { label: string; onClick: () => void };
  duration?: number;
};

const Ctx = createContext<(t: Omit<Toast, "id">) => void>(() => {});

let seq = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = seq++;
      setToasts((ts) => [...ts.slice(-3), { ...t, id }]);
      setTimeout(() => dismiss(id), t.duration ?? 5000);
    },
    [dismiss],
  );

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast pointer-events-auto flex items-start gap-3 rounded-xl border border-navy-600 bg-navy-850 p-3 shadow-xl shadow-black/40"
          >
            {t.icon && <div className="pt-0.5">{t.icon}</div>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{t.title}</p>
              {t.body && <p className="mt-0.5 text-sm text-slate-400">{t.body}</p>}
              {t.action && (
                <button
                  className="btn-primary mt-2 px-3 py-1.5"
                  onClick={() => {
                    t.action!.onClick();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button className="text-slate-500 hover:text-white" onClick={() => dismiss(t.id)} aria-label="Fechar">
              <IconX size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
