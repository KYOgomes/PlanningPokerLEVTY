"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { DECKS } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import { CARD_THEMES, MEMBER_COLORS } from "@/lib/themes";
import { AvatarCropper } from "./AvatarCropper";
import { useAuth } from "./providers/AuthProvider";
import { useTeam } from "./providers/TeamProvider";
import { useToast } from "./providers/ToastProvider";
import { ThemePreviewModal } from "./ThemePreviewModal";
import { Avatar } from "./ui/Avatar";
import { Modal } from "./ui/Modal";
import { PlayingCard } from "./ui/PlayingCard";

const sample = DECKS[0].cards.find((c) => c.value === "5")!;

export function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, refreshMembers } = useAuth();
  const { send } = useTeam();
  const toast = useToast();
  const [nickname, setNickname] = useState(me.nickname ?? "");
  const [color, setColor] = useState(me.color);
  const [theme, setTheme] = useState(me.card_theme);
  const [avatar, setAvatar] = useState<string | null>(me.avatar_url);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast({ title: "Escolha um arquivo de imagem" });
    if (file.size > 15 * 1024 * 1024) return toast({ title: "Imagem muito grande (máx. 15 MB)" });
    setCropSrc(URL.createObjectURL(file));
  }

  async function save() {
    setSaving(true);
    const { error } = await getSupabase()
      .from("members")
      .update({ nickname: nickname.trim().slice(0, 20) || null, color, card_theme: theme, avatar_url: avatar })
      .eq("id", me.id);
    if (error) {
      setSaving(false);
      return toast({ title: "Não foi possível salvar", body: error.message });
    }
    await refreshMembers();
    send({ type: "members" });
    setSaving(false);
    onClose();
  }

  if (cropSrc) {
    return (
      <Modal open={open} onClose={() => setCropSrc(null)} title="Ajustar foto">
        <AvatarCropper
          src={cropSrc}
          onCancel={() => setCropSrc(null)}
          onDone={(dataUrl) => {
            setAvatar(dataUrl);
            setCropSrc(null);
          }}
        />
      </Modal>
    );
  }

  return (
    <>
      <Modal open={open} onClose={onClose} title="Meu perfil" width="max-w-xl">
        <div className="space-y-5">
          <div className="flex items-center gap-5">
            <div className="flex flex-col items-center gap-2">
              <button
                className="group relative rounded-full"
                onClick={() => fileRef.current?.click()}
                title="Trocar foto"
              >
                <Avatar member={{ ...me, nickname, color, avatar_url: avatar }} size={76} />
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-navy-950/60 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
                  📷 Foto
                </span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
              <div className="flex gap-2 text-xs">
                <button className="font-semibold text-levty-400 hover:text-levty-300" onClick={() => fileRef.current?.click()}>
                  {avatar ? "Trocar" : "Enviar foto"}
                </button>
                {avatar && (
                  <button className="text-slate-500 hover:text-rose-300" onClick={() => setAvatar(null)}>
                    Remover
                  </button>
                )}
              </div>
            </div>
            <div className="flex-1">
              <label className="label">Apelido na sala</label>
              <input className="input" value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} />
              <p className="mt-1 text-xs text-slate-500">{me.full_name}</p>
            </div>
          </div>

          <div>
            <label className="label">Cor {avatar && <span className="normal-case">(contorno da foto)</span>}</label>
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
            <div className="mb-1 flex items-end justify-between gap-2">
              <div>
                <label className="label">Tema das suas cartas</label>
                <p className="text-xs text-slate-500">Todo mundo na sala vê suas cartas com esse tema.</p>
              </div>
              <button className="btn-outline shrink-0 px-3 py-1.5 text-xs" onClick={() => setPreview(true)}>
                🔍 Ver de perto
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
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
      {preview && <ThemePreviewModal initialTheme={theme} onClose={() => setPreview(false)} onUse={setTheme} />}
    </>
  );
}
