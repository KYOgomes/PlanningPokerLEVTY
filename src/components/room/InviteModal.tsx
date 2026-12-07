"use client";

import { useState } from "react";
import { displayName } from "@/lib/types";
import { GENERAL, useChat } from "../chat/ChatProvider";
import { useAuth } from "../providers/AuthProvider";
import { useTeam } from "../providers/TeamProvider";
import { useToast } from "../providers/ToastProvider";
import { Avatar } from "../ui/Avatar";
import { IconCheck, IconLink } from "../ui/Icons";
import { Modal } from "../ui/Modal";

export function InviteModal({
  open,
  onClose,
  sprintId,
  sprintName,
}: {
  open: boolean;
  onClose: () => void;
  sprintId: string;
  sprintName: string;
}) {
  const { me, members } = useAuth();
  const { online, send } = useTeam();
  const toast = useToast();
  const chat = useChat();
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const others = members.filter((m) => m.id !== me.id);

  const invite = (id: string) => {
    send({ type: "invite", to: id, from: me.id, sprintId, sprintName });
    setSent((s) => ({ ...s, [id]: true }));
  };
  const invitable = others.filter((m) => online[m.id] && online[m.id].sprintId !== sprintId);

  return (
    <Modal open={open} onClose={onClose} title="Chamar o time para a sala">
      <div className="space-y-2">
        {others.map((m) => {
          const p = online[m.id];
          const here = p?.sprintId === sprintId;
          const status = !m.user_id
            ? "Ainda não criou conta"
            : here
              ? "Já está nesta sala"
              : p
                ? p.sprintName
                  ? `Online · em ${p.sprintName}`
                  : "Online · no início"
                : "Offline";
          return (
            <div key={m.id} className="flex items-center gap-3 rounded-xl border border-navy-700 bg-navy-850 p-3">
              <Avatar member={m} size={38} online={!!p} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white">{displayName(m)}</p>
                <p className={`truncate text-xs ${here ? "text-emerald-400" : "text-slate-400"}`}>
                  {m.full_name} · {status}
                </p>
              </div>
              {here ? (
                <span className="text-emerald-400">
                  <IconCheck />
                </span>
              ) : (
                <button className="btn-primary px-3 py-1.5" disabled={!p || sent[m.id]} onClick={() => invite(m.id)}>
                  {sent[m.id] ? "Chamado ✓" : "Chamar"}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap justify-between gap-2">
        <button
          className="btn-outline"
          onClick={async () => {
            await navigator.clipboard.writeText(window.location.href);
            toast({ title: "Link da sala copiado 📋" });
          }}
        >
          <IconLink size={16} /> Copiar link
        </button>
        <button
          className="btn-outline"
          onClick={async () => {
            if (await chat.send(window.location.href, GENERAL)) {
              toast({ title: "Link da sala enviado no chat do time 💬" });
              onClose();
              chat.openChat(GENERAL);
            }
          }}
        >
          💬 Mandar no chat
        </button>
        <button className="btn-primary" disabled={!invitable.length} onClick={() => invitable.forEach((m) => invite(m.id))}>
          Chamar todos online
        </button>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Quem estiver online recebe um aviso na hora. Para quem está offline, mande o link no chat — fica salvo lá.
      </p>
    </Modal>
  );
}
