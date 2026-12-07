"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase";
import { displayName, type ChatMessage } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam, useTeamEvent } from "../providers/TeamProvider";
import { useToast } from "../providers/ToastProvider";
import { Avatar } from "../ui/Avatar";

/** "general" = chat do time; senão, o id do outro membro (conversa privada) */
export type ConvKey = string;
export const GENERAL = "general";

type ChatCtx = {
  messages: ChatMessage[];
  ready: boolean;
  open: boolean;
  active: ConvKey | null;
  setOpen: (o: boolean) => void;
  /** Abre o chat (já numa conversa, se informada) */
  openChat: (conv?: ConvKey | null) => void;
  setActive: (c: ConvKey | null) => void;
  send: (body: string, conv: ConvKey) => Promise<boolean>;
  unread: Record<ConvKey, number>;
  totalUnread: number;
  convOf: (m: ChatMessage) => ConvKey;
};

const Ctx = createContext<ChatCtx | null>(null);

export function useChat() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useChat fora do ChatProvider");
  return v;
}

const PAGE = 300;

async function fetchRecent(): Promise<ChatMessage[]> {
  const { data } = await getSupabase()
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(PAGE);
  return ((data as ChatMessage[]) ?? []).reverse();
}

async function fetchSince(iso: string): Promise<ChatMessage[]> {
  const { data } = await getSupabase()
    .from("chat_messages")
    .select("*")
    .gt("created_at", iso)
    .order("created_at", { ascending: true });
  return (data as ChatMessage[]) ?? [];
}

function merge(prev: ChatMessage[], incoming: ChatMessage[]) {
  if (!incoming.length) return prev;
  const ids = new Set(prev.map((m) => m.id));
  const add = incoming.filter((m) => !ids.has(m.id));
  if (!add.length) return prev;
  return [...prev, ...add].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-PAGE * 2);
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { me, memberById } = useAuth();
  const { send: sendEvent } = useTeam();
  const toast = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpenState] = useState(false);
  const [active, setActiveState] = useState<ConvKey | null>(null);

  // Última leitura por conversa (guardada no navegador)
  const storeKey = `pp-chat-read:${me.id}`;
  const [lastRead, setLastRead] = useState<Record<ConvKey, string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? "null");
      if (saved && typeof saved === "object") return saved;
    } catch {}
    return { __since: new Date().toISOString() };
  });
  useEffect(() => {
    localStorage.setItem(storeKey, JSON.stringify(lastRead));
  }, [storeKey, lastRead]);

  const openRef = useRef(open);
  const activeRef = useRef(active);
  const messagesRef = useRef(messages);
  useEffect(() => {
    openRef.current = open;
    activeRef.current = active;
    messagesRef.current = messages;
  });

  const convOf = useCallback(
    (m: ChatMessage): ConvKey => (m.recipient_id == null ? GENERAL : m.sender_id === me.id ? m.recipient_id : m.sender_id),
    [me.id],
  );

  const markRead = useCallback((conv: ConvKey) => {
    setLastRead((r) => ({ ...r, [conv]: new Date().toISOString() }));
  }, []);

  // Carga inicial
  useEffect(() => {
    let alive = true;
    fetchRecent().then((msgs) => {
      if (!alive) return;
      setMessages(msgs);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const pullNew = useCallback(async () => {
    const list = messagesRef.current;
    const since = list.length ? list[list.length - 1].created_at : new Date(Date.now() - 86400000).toISOString();
    const incoming = await fetchSince(since);
    if (!incoming.length) return;
    setMessages((prev) => merge(prev, incoming));

    for (const m of incoming) {
      if (m.sender_id === me.id) continue;
      const conv = convOf(m);
      const viewing = openRef.current && activeRef.current === conv && document.visibilityState === "visible";
      if (viewing) {
        markRead(conv);
        continue;
      }
      const from = memberById(m.sender_id);
      const where = conv === GENERAL ? " no chat do time" : "";
      const preview = m.body.length > 90 ? `${m.body.slice(0, 90)}…` : m.body;
      toast({
        title: `${displayName(from)}${where}`,
        body: preview,
        duration: 7000,
        icon: from ? <Avatar member={from} size={32} /> : undefined,
        action: {
          label: "Responder",
          onClick: () => {
            setOpenState(true);
            setActiveState(conv);
            markRead(conv);
          },
        },
      });
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        new Notification(`${displayName(from)}${where}`, { body: preview });
      }
    }
  }, [me.id, convOf, markRead, memberById, toast]);

  useTeamEvent((e) => {
    if (e.type === "chat" && e.from !== me.id && (e.to === null || e.to === me.id)) pullNew();
    if (e.type === "sync" && e.sprintId === null) pullNew(); // reconectou
  });

  const send = useCallback(
    async (body: string, conv: ConvKey) => {
      const text = body.trim().slice(0, 2000);
      if (!text) return false;
      const recipient = conv === GENERAL ? null : conv;
      const { data, error } = await getSupabase()
        .from("chat_messages")
        .insert({ sender_id: me.id, recipient_id: recipient, body: text })
        .select()
        .single();
      if (error || !data) {
        toast({ title: "Mensagem não enviada", body: error?.message });
        return false;
      }
      setMessages((prev) => merge(prev, [data as ChatMessage]));
      markRead(conv);
      sendEvent({ type: "chat", from: me.id, to: recipient });
      return true;
    },
    [me.id, markRead, sendEvent, toast],
  );

  const unread = useMemo(() => {
    const out: Record<ConvKey, number> = {};
    for (const m of messages) {
      if (m.sender_id === me.id) continue;
      const conv = convOf(m);
      const since = lastRead[conv] ?? lastRead.__since ?? "";
      if (m.created_at > since) out[conv] = (out[conv] ?? 0) + 1;
    }
    // a conversa aberta na tela não conta como não lida
    if (open && active) delete out[active];
    return out;
  }, [messages, lastRead, me.id, convOf, open, active]);

  const totalUnread = Object.values(unread).reduce((a, b) => a + b, 0);

  const setActive = useCallback(
    (c: ConvKey | null) => {
      if (activeRef.current) markRead(activeRef.current);
      setActiveState(c);
      if (c) markRead(c);
    },
    [markRead],
  );

  const setOpen = useCallback(
    (o: boolean) => {
      if (!o && activeRef.current) markRead(activeRef.current);
      setOpenState(o);
    },
    [markRead],
  );

  const openChat = useCallback(
    (conv?: ConvKey | null) => {
      setOpenState(true);
      if (conv !== undefined) setActive(conv);
    },
    [setActive],
  );

  const value = useMemo(
    () => ({ messages, ready, open, active, setOpen, openChat, setActive, send, unread, totalUnread, convOf }),
    [messages, ready, open, active, setOpen, openChat, setActive, send, unread, totalUnread, convOf],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
