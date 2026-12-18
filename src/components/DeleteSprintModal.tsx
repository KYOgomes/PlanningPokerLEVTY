"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import type { Sprint } from "@/lib/types";
import { useTeam } from "./providers/TeamProvider";
import { Modal } from "./ui/Modal";

/** Confirmação para excluir uma sprint ativa (só o admin consegue — o banco também garante). */
export function DeleteSprintModal({
  sprint,
  onClose,
  onDeleted,
}: {
  sprint: Pick<Sprint, "id" | "name">;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { send } = useTeam();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    const { data, error } = await getSupabase().from("sprints").delete().eq("id", sprint.id).select("id");
    if (error || !data?.length) {
      setBusy(false);
      setError(error?.message ?? "Não foi possível excluir. Só o Caio pode excluir sprints, e só enquanto estão ativas.");
      return;
    }
    send({ type: "sync", sprintId: sprint.id });
    onDeleted?.();
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="Excluir sprint?">
      <div className="space-y-4">
        <p className="text-sm text-slate-300">
          A sprint <b className="text-white">{sprint.name}</b> será apagada junto com todos os cards, votos e objetivos dela.
          Isso não pode ser desfeito.
        </p>
        <p className="text-xs text-slate-500">Se quiser só guardar no histórico, use “Encerrar sprint” na aba Meta.</p>
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn bg-rose-500 text-[#fff] hover:bg-rose-400 disabled:opacity-60"
            onClick={remove}
            disabled={busy}
            autoFocus
          >
            {busy ? "Excluindo…" : "Excluir sprint"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
