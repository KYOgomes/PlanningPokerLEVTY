"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DECKS } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import type { Sprint } from "@/lib/types";
import { useAuth } from "./providers/AuthProvider";
import { useTeam } from "./providers/TeamProvider";
import { Modal } from "./ui/Modal";
import { PlayingCard } from "./ui/PlayingCard";

export function DeckPicker({ value, onChange, theme }: { value: string; onChange: (id: string) => void; theme: string }) {
  return (
    <div className="grid gap-2">
      {DECKS.map((d) => (
        <button
          type="button"
          key={d.id}
          onClick={() => onChange(d.id)}
          className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
            value === d.id ? "border-levty-400 bg-levty-400/10" : "border-navy-700 hover:border-navy-500"
          }`}
        >
          <div className="flex -space-x-8">
            {d.cards.slice(2, 5).map((c, i) => (
              <div key={c.value} style={{ transform: `rotate(${(i - 1) * 8}deg)` }}>
                <PlayingCard card={c} theme={theme} size="sm" />
              </div>
            ))}
          </div>
          <div className="min-w-0 pl-2">
            <p className="text-sm font-semibold text-white">{d.name}</p>
            <p className="truncate text-xs text-slate-400">{d.description}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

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
  const [goal, setGoal] = useState(sprint?.goal ?? "");
  const [target, setTarget] = useState(sprint?.target_points?.toString() ?? "");
  const [start, setStart] = useState(sprint?.start_date ?? "");
  const [end, setEnd] = useState(sprint?.end_date ?? "");
  const [objectives, setObjectives] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const sb = getSupabase();
    const fields = {
      name: name.trim(),
      deck,
      goal: goal.trim() || null,
      target_points: target ? Number(target) : null,
      start_date: start || null,
      end_date: end || null,
    };

    if (sprint) {
      const { error } = await sb.from("sprints").update(fields).eq("id", sprint.id);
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
    const lines = objectives
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length) {
      await sb.from("sprint_objectives").insert(lines.map((title, i) => ({ sprint_id: data.id, title, position: i })));
    }
    send({ type: "sync", sprintId: null });
    router.push(`/sprint/${data.id}`);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={sprint ? "Editar sprint" : "Nova sprint"} width="max-w-2xl">
      <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label className="label">Nome</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sprint 56" required autoFocus />
          </div>
          <div>
            <label className="label">🎯 Meta da sprint</label>
            <textarea
              className="input min-h-[84px] resize-y"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Ex.: Lançar o novo fluxo de onboarding para clientes beta"
            />
          </div>
          {!sprint && (
            <div>
              <label className="label">Objetivos (um por linha)</label>
              <textarea
                className="input min-h-[84px] resize-y"
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                placeholder={"Tela de cadastro pronta\nIntegração com pagamento\nTestes E2E do checkout"}
              />
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Meta pts</label>
              <input className="input" type="number" min={0} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="40" />
            </div>
            <div>
              <label className="label">Início</label>
              <input className="input px-2" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <label className="label">Fim</label>
              <input className="input px-2" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
        </div>
        <div>
          <label className="label">Baralho</label>
          <DeckPicker value={deck} onChange={setDeck} theme={me.card_theme} />
        </div>
        <div className="flex items-center justify-end gap-2 md:col-span-2">
          {error && <p className="mr-auto text-sm text-rose-300">{error}</p>}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={saving || !name.trim()}>
            {saving ? "Salvando…" : sprint ? "Salvar" : "Criar e abrir sala"}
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
