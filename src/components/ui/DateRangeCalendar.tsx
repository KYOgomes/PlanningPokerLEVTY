"use client";

import { useState } from "react";

/** Datas no formato do banco: "AAAA-MM-DD" (sem fuso, para não pular dia). */
type ISO = string;

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];
const MONTH_FMT = new Intl.DateTimeFormat("pt-BR", { month: "long" });
const monthLabel = (d: Date) => {
  const m = MONTH_FMT.format(d);
  return `${m[0].toUpperCase()}${m.slice(1)} ${d.getFullYear()}`;
};
const SHORT_FMT = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromISO = (s: ISO) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: ISO, n: number) => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
const daysBetween = (a: ISO, b: ISO) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
export const shortDate = (s: ISO) => SHORT_FMT.format(fromISO(s)).replace(".", "");

/** Calendário de período: 1º clique = início, 2º clique = fim. */
export function DateRangeCalendar({
  start,
  end,
  onChange,
}: {
  start: ISO | null;
  end: ISO | null;
  onChange: (start: ISO | null, end: ISO | null) => void;
}) {
  const today = toISO(new Date());
  const [view, setView] = useState(() => {
    const d = fromISO(start ?? today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [hover, setHover] = useState<ISO | null>(null);

  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(1 - first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });
  // esconde a última semana se ela for toda do mês seguinte
  const cells = days[35].getMonth() !== view.getMonth() ? days.slice(0, 35) : days;

  const rangeEnd = end ?? (start && hover && hover > start ? hover : null);

  function pick(d: ISO) {
    if (!start || end || d < start) onChange(d, null);
    else onChange(start, d);
  }

  function preset(weeks: number) {
    const s = start ?? today;
    onChange(s, addDays(s, weeks * 7 - 1));
  }

  const move = (n: number) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1));

  return (
    <div className="rounded-xl border border-navy-700 bg-navy-950/50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="icon-btn h-7 w-7" onClick={() => move(-1)} aria-label="Mês anterior">
          ‹
        </button>
        <span className="text-sm font-semibold text-white">{monthLabel(view)}</span>
        <button type="button" className="icon-btn h-7 w-7" onClick={() => move(1)} aria-label="Próximo mês">
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-500">
        {WEEK.map((w, i) => (
          <span key={i} className="py-1">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5" onMouseLeave={() => setHover(null)}>
        {cells.map((d) => {
          const iso = toISO(d);
          const out = d.getMonth() !== view.getMonth();
          const isStart = iso === start;
          const isEnd = iso === rangeEnd;
          const inside = !!start && !!rangeEnd && iso > start && iso < rangeEnd;
          const weekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div
              key={iso}
              className={`flex justify-center ${inside ? "bg-levty-400/15" : ""} ${
                isStart && rangeEnd ? "bg-gradient-to-r from-transparent from-50% to-levty-400/15 to-50%" : ""
              } ${isEnd && start ? "bg-gradient-to-l from-transparent from-50% to-levty-400/15 to-50%" : ""}`}
            >
              <button
                type="button"
                onClick={() => pick(iso)}
                onMouseEnter={() => setHover(iso)}
                className={`relative h-8 w-8 rounded-full text-xs font-semibold transition ${
                  isStart || isEnd
                    ? "bg-levty-400 text-navy-950 shadow-md shadow-levty-500/30"
                    : inside
                      ? "text-white hover:bg-levty-400/30"
                      : out
                        ? "text-slate-600 hover:bg-navy-700"
                        : weekend
                          ? "text-slate-500 hover:bg-navy-700"
                          : "text-slate-200 hover:bg-navy-700"
                }`}
              >
                {d.getDate()}
                {iso === today && !isStart && !isEnd && (
                  <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-levty-400" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-navy-800 pt-3">
        {[1, 2, 3].map((w) => (
          <button
            type="button"
            key={w}
            onClick={() => preset(w)}
            className="rounded-full border border-navy-600 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 transition hover:border-levty-500 hover:text-white"
          >
            {w} semana{w > 1 ? "s" : ""}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-400">
          {start && end ? (
            <>
              <b className="text-white">{shortDate(start)}</b> → <b className="text-white">{shortDate(end)}</b> ·{" "}
              {daysBetween(start, end) + 1} dias
            </>
          ) : start ? (
            "Agora escolha o fim"
          ) : (
            "Escolha o início"
          )}
        </span>
        {(start || end) && (
          <button type="button" className="text-[11px] text-slate-500 hover:text-rose-300" onClick={() => onChange(null, null)}>
            limpar
          </button>
        )}
      </div>
    </div>
  );
}
