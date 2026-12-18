"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DECKS } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import type { Sprint } from "@/lib/types";
import { useAuth } from "./providers/AuthProvider";
import { useTeam } from "./providers/TeamProvider";
import { Modal } from "./ui/Modal";
import { DateRangeCalendar } from "./ui/DateRangeCalendar";
import { EmojiText } from "./ui/Emoji";
import { IconPlus, IconX } from "./ui/Icons";

export function DeckPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {DECKS.map((d) => (
        <button
          type="button"
          key={d.id}
          onClick={() => onChange(d.id)}
          className={`min-w-0 rounded-xl border px-3 py-2 text-left transition ${
            value === d.id ? "border-levty-400 bg-levty-400/10" : "border-navy-700 hover:border-navy-500"
          }`}
        >
          <p className="truncate text-sm font-semibold text-white">{d.name}</p>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            <EmojiText text={d.cards.filter((c) => c.points != null).slice(0, 5).map((c) => c.label).join(" ")} size="1.35em" />
          </p>
        </button>
      ))}
    </div>
  );
}

type Draft = { key: number; title: string };
let draftKey = 0;
const blank = (): Draft => ({ key: ++draftKey, title: "" });

export function SprintFormModal({
  open,
  onClose,
  sprint,
  suggestedName,
}: {
  open: boolean;
  onClose: () => void;
  /** Se informado, edita a sprint em vez de criar */
  sprint?: Sprint;
  suggestedName?: string;
}) {
  const { me } = useAuth();
  const { send } = useTeam();
  const router = useRouter();
  const [name, setName] = useState(sprint?.name ?? suggestedName ?? "");
  const [deck, setDeck] = useState(sprint?.deck ?? "fibonacci");
  const [start, setStart] = useState<string | null>(sprint?.start_date ?? null);
  const [end, setEnd] = useState<string | null>(sprint?.end_date ?? null);
  // edição: dá para reativar uma sprint encerrada (ou desfazer o "Concluir votação")
  const [status, setStatus] = useState<Sprint["status"]>(sprint?.status ?? "active");
  const [planned, setPlanned] = useState(!!sprint?.planning_done_at);
  const [cards, setCards] = useState<Draft[]>(() => [blank()]);
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const titles = cards.map((c) => c.title.trim()).filter(Boolean);

  function addCard(after?: number) {
    const d = blank();
    setCards((list) => {
      const i = after == null ? list.length : list.findIndex((c) => c.key === after) + 1;
      return [...list.slice(0, i), d, ...list.slice(i)];
    });
    setFocusKey(d.key);
  }

  function removeCard(key: number) {
    setCards((list) => (list.length > 1 ? list.filter((c) => c.key !== key) : [blank()]));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const sb = getSupabase();
    const fields = { name: name.trim(), deck, start_date: start, end_date: start ? end : null };

    if (sprint) {
      const update: Partial<Sprint> = { ...fields };
      if (status !== sprint.status) {
        update.status = status;
        update.closed_at = status === "closed" ? new Date().toISOString() : null;
        if (status === "closed") Object.assign(update, { current_story_id: null, timer_ends_at: null });
      }
      // só mexe na coluna se mudou (ela vem da migração 005)
      if (planned !== !!sprint.planning_done_at) update.planning_done_at = planned ? new Date().toISOString() : null;
      const { error } = await sb.from("sprints").update(update).eq("id", sprint.id);
      setSaving(false);
      if (error) return setError(error.message);
      send({ type: "sync", sprintId: sprint.id });
      onClose();
      return;
    }

    const { data, error } = await sb
      .from("sprints")
      .insert({ ...fields, created_by: me.id })
      .select()
      .single();
    if (error || !data) {
      setSaving(false);
      return setError(error?.message ?? "Erro ao criar sprint");
    }
    if (titles.length) {
      const { data: rows } = await sb
        .from("stories")
        .insert(titles.map((title, i) => ({ sprint_id: data.id, title: title.slice(0, 200), position: i })))
        .select("id, position")
        .order("position");
      if (rows?.length) await sb.from("sprints").update({ current_story_id: rows[0].id }).eq("id", data.id);
    }
    send({ type: "sync", sprintId: null });
    router.push(`/sprint/${data.id}`);
    onClose();
  }

  const deckField = (
    <div>
      <label className="label">Baralho</label>
      <DeckPicker value={deck} onChange={setDeck} />
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title={sprint ? "Editar sprint" : "Nova sprint"} width="max-w-4xl">
      <form onSubmit={submit} className="grid gap-6 md:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <div>
            <label className="label">Nome</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sprint 56" required autoFocus />
          </div>

          {sprint && deckField}

          {sprint && (
            <div>
              <label className="label">Situação</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["active", "🟢 Ativa", "Aparece no lobby, dá para votar"],
                    ["closed", "📦 Encerrada", "Só no histórico"],
                  ] as const
                ).map(([value, label, hint]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setStatus(value)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      status === value ? "border-levty-400 bg-levty-400/10" : "border-navy-600 hover:border-navy-500"
                    }`}
                  >
                    <span className="block text-sm font-semibold text-white">{label}</span>
                    <span className="block text-[11px] text-slate-400">{hint}</span>
                  </button>
                ))}
              </div>
              {sprint.status === "closed" && status === "active" && (
                <p className="mt-1.5 text-xs text-emerald-300">Ao salvar, a sprint volta a ficar ativa.</p>
              )}
              {sprint.planning_done_at && (
                <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={planned} onChange={(e) => setPlanned(e.target.checked)} className="accent-levty-400" />
                  Planejamento concluído (desmarque para reabrir a votação)
                </label>
              )}
            </div>
          )}

          {!sprint && (
            <div>
              <div className="flex items-end justify-between">
                <label className="label">Cards para estimar</label>
                {titles.length > 0 && <span className="mb-1.5 text-xs text-slate-500">{titles.length} card{titles.length > 1 ? "s" : ""}</span>}
              </div>
              <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
                {cards.map((c, i) => (
                  <div key={c.key} className="group flex items-center gap-2">
                    <span className="w-5 shrink-0 text-right text-xs font-bold text-slate-500">{i + 1}</span>
                    <input
                      className="input py-2"
                      value={c.title}
                      maxLength={200}
                      placeholder={i === 0 ? "Ex.: LEV-123 Login com Google" : "Título do card"}
                      ref={(el) => {
                        if (el && focusKey === c.key) {
                          el.focus();
                          setFocusKey(null);
                        }
                      }}
                      onChange={(e) => setCards((list) => list.map((x) => (x.key === c.key ? { ...x, title: e.target.value } : x)))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (c.title.trim()) addCard(c.key);
                        } else if (e.key === "Backspace" && !c.title && cards.length > 1) {
                          e.preventDefault();
                          setFocusKey(cards[Math.max(0, i - 1)].key);
                          removeCard(c.key);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="shrink-0 text-slate-600 transition hover:text-rose-300"
                      onClick={() => removeCard(c.key)}
                      aria-label="Remover card"
                    >
                      <IconX size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => addCard()}
                className="mt-2 ml-7 flex w-[calc(100%-3.25rem)] items-center justify-center gap-1.5 rounded-lg border border-dashed border-navy-600 py-2 text-sm font-semibold text-levty-400 transition hover:border-levty-500 hover:bg-levty-400/5 hover:text-levty-300"
              >
                <IconPlus size={16} /> Adicionar card
              </button>
              <p className="mt-2 ml-7 text-xs text-slate-500">
                Enter cria o próximo. As rodadas de votação são por card, e a 🎯 meta da sprint é definida no final.
              </p>
            </div>
          )}

        </div>

        <div className="min-w-0 space-y-4">
          <div>
            <label className="label">Período</label>
            <DateRangeCalendar
              start={start}
              end={end}
              onChange={(s, e) => {
                setStart(s);
                setEnd(e);
              }}
            />
          </div>
          {!sprint && deckField}
        </div>

        <div className="flex items-center justify-end gap-2 md:col-span-2">
          {error && <p className="mr-auto text-sm text-rose-300">{error}</p>}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={saving || !name.trim()}>
            {saving ? "Salvando…" : sprint ? "Salvar" : titles.length ? `Criar com ${titles.length} card${titles.length > 1 ? "s" : ""}` : "Criar e abrir sala"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function nextSprintName(sprints: Pick<Sprint, "name">[]) {
  const nums = sprints.map((s) => Number(s.name.match(/(\d+)\s*$/)?.[1])).filter((n) => Number.isFinite(n));
  return nums.length ? `Sprint ${Math.max(...nums) + 1}` : "Sprint 1";
}
