"use client";

import { useState } from "react";
import { DECKS } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import { CARD_THEMES, MEMBER_COLORS } from "@/lib/themes";
import { useAuth } from "./providers/AuthProvider";
import { useTeam } from "./providers/TeamProvider";
import { Avatar } from "./ui/Avatar";
import { Modal } from "./ui/Modal";
import { PlayingCard } from "./ui/PlayingCard";

const sample = DECKS[0].cards.find((c) => c.value === "5")!;

export function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, refreshMembers } = useAuth();
  const { send } = useTeam();
  const [nickname, setNickname] = useState(me.nickname ?? "");
  const [color, setColor] = useState(me.color);
  const [theme, setTheme] = useState(me.card_theme);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await getSupabase()
      .from("members")
      .update({ nickname: nickname.trim().slice(0, 20) || null, color, card_theme: theme })
      .eq("id", me.id);
    await refreshMembers();
    send({ type: "members" });
    setSaving(false);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Meu perfil" width="max-w-xl">
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Avatar member={{ ...me, nickname, color }} size={52} />
          <div className="flex-1">
            <label className="label">Apelido na sala</label>
            <input className="input" value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">{me.full_name}</p>
          </div>
        </div>

        <div>
          <label className="label">Cor</label>
          <div className="flex flex-wrap gap-2">
            {MEMBER_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`h-8 w-8 rounded-full transition ${color === c ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-navy-900" : ""}`}
                style={{ background: c }}
                aria-label={c}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="label">Tema das suas cartas</label>
          <p className="mb-3 text-xs text-slate-500">Todo mundo na sala vê suas cartas com esse tema.</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {CARD_THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-2 transition ${
                  theme === t.id ? "border-levty-400 bg-levty-400/10" : "border-navy-700 hover:border-navy-500"
                }`}
              >
                <div className="flex -space-x-5">
                  <PlayingCard card={sample} theme={t.id} size="sm" faceUp={false} />
                  <div className="rotate-6">
                    <PlayingCard card={sample} theme={t.id} size="sm" />
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-300">{t.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
