"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase";
import { displayName, type Sprint, type Story } from "@/lib/types";
import { Avatar } from "../ui/Avatar";
import { useAuth } from "./AuthProvider";
import { useToast } from "./ToastProvider";

/**
 * Um único canal realtime para o time todo:
 *  - presence: quem está online e em qual sala (sprint)
 *  - broadcast: convites, emojis arremessados, contagem 3-2-1, "sync" (alguém mudou dados)
 */

export type PresenceInfo = { memberId: string; sprintId: string | null; sprintName: string | null };

/**
 * Mudança na sala enviada direto pelo canal: todos aplicam na hora (sem esperar o banco).
 * O banco continua sendo a fonte da verdade; quem fez a mudança grava e os outros conferem depois.
 */
export type RoomOp =
  | { kind: "vote"; storyId: string; round: number; memberId: string; value: string | null }
  | { kind: "story"; storyId: string; fields: Partial<Story> }
  | { kind: "sprint"; fields: Partial<Sprint> };

export type TeamEvent =
  | { type: "invite"; to: string; from: string; sprintId: string; sprintName: string }
  | { type: "emoji"; sprintId: string; from: string; to: string; emoji: string }
  | { type: "countdown"; sprintId: string; storyId: string; from: string }
  /** from = quem mudou (ele mesmo não precisa recarregar) */
  | { type: "sync"; sprintId: string | null; from?: string }
  | { type: "room"; sprintId: string; op: RoomOp }
  | { type: "members" }
  /** Só avisa que há mensagem nova; o conteúdo é buscado no banco (respeitando quem pode ler). */
  | { type: "chat"; from: string; to: string | null }
  /** Alguém digitando na sala: título de card ou a meta (text vazio = parou) */
  | { type: "typing"; sprintId: string; from: string; text: string; field?: "card" | "goal" };

const EVENTS: TeamEvent["type"][] = ["invite", "emoji", "countdown", "sync", "room", "members", "chat", "typing"];

type Listener = (e: TeamEvent) => void;

type TeamCtx = {
  online: Record<string, PresenceInfo>;
  connected: boolean;
  setLocation: (sprintId: string | null, sprintName: string | null) => void;
  /** Envia para todos (e também dispara localmente) */
  send: (e: TeamEvent) => void;
  listen: (fn: Listener) => () => void;
};

const Ctx = createContext<TeamCtx | null>(null);

export function useTeam() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTeam fora do TeamProvider");
  return v;
}

/** Escuta eventos do time; o handler pode mudar a cada render sem re-inscrever. */
export function useTeamEvent(fn: Listener) {
  const { listen } = useTeam();
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => listen((e) => ref.current(e)), [listen]);
}

export function TeamProvider({ children }: { children: ReactNode }) {
  const { me, memberById, refreshMembers } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [online, setOnline] = useState<Record<string, PresenceInfo>>({});
  const [connected, setConnected] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const locationRef = useRef<{ sprintId: string | null; sprintName: string | null }>({ sprintId: null, sprintName: null });
  const listeners = useRef(new Set<Listener>());
  const connectedRef = useRef(false);

  const dispatch = useCallback((e: TeamEvent) => {
    listeners.current.forEach((fn) => fn(e));
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    const channel = sb.channel("levty-poker-team", {
      config: { presence: { key: me.id }, broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<PresenceInfo>();
      const next: Record<string, PresenceInfo> = {};
      for (const [key, metas] of Object.entries(state)) {
        const last = metas[metas.length - 1];
        if (last) next[key] = { memberId: key, sprintId: last.sprintId ?? null, sprintName: last.sprintName ?? null };
      }
      setOnline(next);
    });

    for (const ev of EVENTS) {
      channel.on("broadcast", { event: ev }, ({ payload }) => dispatch(payload as TeamEvent));
    }

    channel.subscribe((status) => {
      const ok = status === "SUBSCRIBED";
      connectedRef.current = ok;
      setConnected(ok);
      if (ok) {
        channel.track({ memberId: me.id, ...locationRef.current });
        // reconectou: pede para as telas recarregarem os dados
        dispatch({ type: "sync", sprintId: null });
      }
    });

    return () => {
      connectedRef.current = false;
      sb.removeChannel(channel);
      channelRef.current = null;
    };
  }, [me.id, dispatch]);

  const setLocation = useCallback(
    (sprintId: string | null, sprintName: string | null) => {
      locationRef.current = { sprintId, sprintName };
      if (connectedRef.current) channelRef.current?.track({ memberId: me.id, sprintId, sprintName });
    },
    [me.id],
  );

  const send = useCallback(
    (e: TeamEvent) => {
      dispatch(e);
      channelRef.current?.send({ type: "broadcast", event: e.type, payload: e });
    },
    [dispatch],
  );

  const listen = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => {
      listeners.current.delete(fn);
    };
  }, []);

  // Alguém mudou apelido / cor / tema
  useEffect(() => listen((e) => e.type === "members" && void refreshMembers()), [listen, refreshMembers]);

  // Convites recebidos
  useEffect(
    () =>
      listen((e) => {
        if (e.type !== "invite" || e.to !== me.id) return;
        const from = memberById(e.from);
        const title = `${displayName(from)} te chamou para a sala`;
        toast({
          title,
          body: e.sprintName,
          duration: 15000,
          icon: from ? <Avatar member={from} size={32} /> : undefined,
          action: { label: "Entrar na sala", onClick: () => router.push(`/sprint/${e.sprintId}`) },
        });
        if (document.hidden && "Notification" in window && Notification.permission === "granted") {
          const n = new Notification(title, { body: e.sprintName });
          n.onclick = () => {
            window.focus();
            router.push(`/sprint/${e.sprintId}`);
          };
        }
      }),
    [listen, me.id, memberById, router, toast],
  );

  const value = useMemo(() => ({ online, connected, setLocation, send, listen }), [online, connected, setLocation, send, listen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
