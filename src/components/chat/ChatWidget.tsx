"use client";

import { usePathname } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { displayName, type ChatMessage, type Member } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam } from "../providers/TeamProvider";
import { Avatar } from "../ui/Avatar";
import { LevtyMonogram } from "../ui/Brand";
import { IconArrowLeft, IconChat, IconSend, IconX } from "../ui/Icons";
import { GENERAL, useChat, type ConvKey } from "./ChatProvider";
import { RoomLinkCard } from "./RoomLinkCard";

const URL_RE = /(https?:\/\/[^\s]+)/g;
const ROOM_RE = /\/sprint\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

function hhmm(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return "Hoje";
  if (d.toDateString() === yest.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

/** Texto com links clicáveis; links de sala viram cartões (rooms). */
function splitBody(body: string) {
  const rooms: string[] = [];
  const parts: ReactNode[] = [];
  body.split(URL_RE).forEach((part, i) => {
    if (i % 2 === 1) {
      const room = part.match(ROOM_RE)?.[1];
      if (room) {
        if (!rooms.includes(room)) rooms.push(room);
        return;
      }
      parts.push(
        <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all underline underline-offset-2">
          {part}
        </a>,
      );
    } else if (part) {
      parts.push(<Fragment key={i}>{part}</Fragment>);
    }
  });
  const onlyRooms = rooms.length > 0 && !body.replace(URL_RE, (u) => (ROOM_RE.test(u) ? "" : u)).trim();
  return { parts: onlyRooms ? null : parts, rooms };
}

export function ChatWidget() {
  const { open, setOpen, totalUnread } = useChat();
  // ao fechar, o painel fica montado até a animação de saída terminar
  const [shown, setShown] = useState(open);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setShown(true);
  }
  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className={`fixed bottom-5 left-5 z-40 flex h-13 w-13 items-center justify-center rounded-full shadow-xl shadow-black/40 transition duration-300 hover:scale-105 active:scale-95 ${
          open
            ? "bg-navy-700 text-white"
            : totalUnread > 0
              ? "chat-unread bg-levty-400 text-navy-950"
              : "bg-levty-400 text-navy-950"
        }`}
        aria-label={open ? "Fechar chat" : totalUnread > 0 ? `Abrir chat (${totalUnread} mensagens novas)` : "Abrir chat"}
        title={totalUnread > 0 ? `${totalUnread} mensage${totalUnread > 1 ? "ns novas" : "m nova"}` : "Chat do time"}
      >
        {open ? <IconX size={22} /> : <IconChat size={24} />}
      </button>
      {shown && <ChatPanel closing={!open} onClosed={() => setShown(false)} />}
    </>
  );
}

function ChatPanel({ closing, onClosed }: { closing: boolean; onClosed: () => void }) {
  const { active } = useChat();
  return (
    <div
      onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClosed()}
      className={`${closing ? "animate-chat-out pointer-events-none" : "animate-chat-in"} fixed bottom-22 left-5 z-40 flex h-[min(560px,calc(100dvh-8rem))] w-[min(380px,calc(100vw-2.5rem))] origin-bottom-left flex-col overflow-hidden rounded-2xl border border-navy-600 bg-navy-900 shadow-2xl shadow-black/60`}
    >
      {active ? <Conversation conv={active} /> : <ConversationList />}
    </div>
  );
}

function ConversationList() {
  const { me, members } = useAuth();
  const { online } = useTeam();
  const { messages, unread, setActive, setOpen, convOf } = useChat();

  const lastOf = useMemo(() => {
    const out: Record<ConvKey, ChatMessage> = {};
    for (const m of messages) out[convOf(m)] = m;
    return out;
  }, [messages, convOf]);

  const others = members.filter((m) => m.id !== me.id);
  const preview = (conv: ConvKey) => {
    const m = lastOf[conv];
    if (!m) return null;
    const who = m.sender_id === me.id ? "Você: " : conv === GENERAL ? `${displayName(members.find((x) => x.id === m.sender_id))}: ` : "";
    const text = ROOM_RE.test(m.body) && !m.body.replace(URL_RE, "").trim() ? "🃏 Link de sala" : m.body;
    return `${who}${text}`;
  };

  const row = ({ conv, title, sub, avatar, disabled }: { conv: ConvKey; title: string; sub: string; avatar: ReactNode; disabled?: boolean }) => (
    <button
      key={conv}
      onClick={() => setActive(conv)}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-navy-800 ${disabled ? "opacity-50" : ""}`}
    >
      {avatar}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`truncate text-sm ${unread[conv] ? "font-bold text-white" : "font-semibold text-slate-200"}`}>{title}</p>
          {lastOf[conv] && <span className="shrink-0 text-[10px] text-slate-500">{hhmm(lastOf[conv].created_at)}</span>}
        </div>
        <p className={`truncate text-xs ${unread[conv] ? "text-slate-200" : "text-slate-500"}`}>{preview(conv) ?? sub}</p>
      </div>
      {unread[conv] ? (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-levty-400 px-1.5 text-[11px] font-bold text-navy-950">
          {unread[conv]}
        </span>
      ) : null}
    </button>
  );

  return (
    <>
      <div className="flex items-center justify-between border-b border-navy-700 px-4 py-3">
        <div>
          <p className="font-bold text-white">Mensagens</p>
          <p className="text-xs text-slate-400">Chat do time e conversas privadas</p>
        </div>
        <button className="icon-btn h-8 w-8" onClick={() => setOpen(false)} aria-label="Fechar">
          <IconX size={18} />
        </button>
      </div>
      <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {row({
          conv: GENERAL,
          title: "Time Levty",
          sub: "Todo mundo do time",
          avatar: (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-levty-600 to-levty-400 text-white">
              <LevtyMonogram height={18} />
            </span>
          ),
        })}
        <p className="px-3 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Privado</p>
        {others.map((m) =>
          row({
            conv: m.id,
            title: displayName(m),
            sub: !m.user_id ? "Ainda não criou conta" : online[m.id] ? "Online" : "Offline",
            avatar: <Avatar member={m} size={40} online={!!online[m.id]} />,
            disabled: !m.user_id,
          }),
        )}
      </div>
    </>
  );
}

function Conversation({ conv }: { conv: ConvKey }) {
  const { me, members, memberById } = useAuth();
  const { online } = useTeam();
  const { messages, send, setActive, setOpen, convOf, ready } = useChat();
  const path = usePathname();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const other: Member | undefined = conv === GENERAL ? undefined : memberById(conv);
  const msgs = useMemo(() => messages.filter((m) => convOf(m) === conv), [messages, conv, convOf]);
  const roomId = path.match(ROOM_RE)?.[1];
  const canSend = conv === GENERAL || !!other?.user_id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs.length, conv]);
  useEffect(() => {
    inputRef.current?.focus();
  }, [conv]);

  async function submit(body = text) {
    if (!body.trim() || sending) return;
    setSending(true);
    const ok = await send(body, conv);
    setSending(false);
    if (ok && body === text) setText("");
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <>
      <div className="flex items-center gap-2 border-b border-navy-700 px-2 py-2">
        <button className="icon-btn h-9 w-9" onClick={() => setActive(null)} aria-label="Voltar">
          <IconArrowLeft size={18} />
        </button>
        {other ? (
          <Avatar member={other} size={34} online={!!online[other.id]} />
        ) : (
          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-gradient-to-br from-levty-600 to-levty-400 text-white">
            <LevtyMonogram height={15} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-white">{other ? displayName(other) : "Time Levty"}</p>
          <p className="truncate text-[11px] text-slate-400">
            {other
              ? online[other.id]
                ? online[other.id].sprintName
                  ? `Online · em ${online[other.id].sprintName}`
                  : "Online"
                : "Offline"
              : `${members.filter((m) => online[m.id]).length} online agora`}
          </p>
        </div>
        <button className="icon-btn h-9 w-9" onClick={() => setOpen(false)} aria-label="Fechar">
          <IconX size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {ready && msgs.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-slate-500">
            <span className="text-3xl">💬</span>
            {other ? `Comece uma conversa com ${displayName(other)}` : "Diga oi pro time!"}
          </div>
        )}
        {msgs.map((m, i) => {
          const prev = msgs[i - 1];
          const mine = m.sender_id === me.id;
          const newDay = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
          const sameRun =
            !newDay && prev?.sender_id === m.sender_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60000;
          const sender = memberById(m.sender_id);
          const { parts, rooms } = splitBody(m.body);
          return (
            <Fragment key={m.id}>
              {newDay && (
                <div className="my-3 flex items-center gap-3 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  <span className="h-px flex-1 bg-navy-700" />
                  {dayLabel(m.created_at)}
                  <span className="h-px flex-1 bg-navy-700" />
                </div>
              )}
              <div className={`flex items-end gap-2 ${mine ? "justify-end" : ""} ${sameRun ? "mt-0.5" : "mt-3"}`}>
                {!mine && conv === GENERAL && (
                  <div className="w-7 shrink-0">{!sameRun && sender && <Avatar member={sender} size={28} />}</div>
                )}
                <div className={`flex max-w-[82%] flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                  {!mine && conv === GENERAL && !sameRun && (
                    <span className="px-1 text-[11px] font-semibold" style={{ color: sender?.color }}>
                      {displayName(sender)}
                    </span>
                  )}
                  {parts && (
                    <div
                      className={`rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap ${
                        mine ? "rounded-br-md bg-levty-400 text-navy-950" : "rounded-bl-md bg-navy-700 text-slate-100"
                      }`}
                      title={hhmm(m.created_at)}
                    >
                      {parts}
                    </div>
                  )}
                  {rooms.map((id) => (
                    <RoomLinkCard key={id} sprintId={id} />
                  ))}
                  {!sameRun || i === msgs.length - 1 ? (
                    <span className="px-1 text-[10px] text-slate-500">{hhmm(m.created_at)}</span>
                  ) : null}
                </div>
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef} />
      </div>

      {canSend ? (
        <div className="border-t border-navy-700 p-2">
          {roomId && (
            <button
              onClick={() => submit(`${window.location.origin}/sprint/${roomId}`)}
              className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-levty-500/40 bg-levty-400/10 px-3 py-1 text-xs font-semibold text-levty-300 transition hover:bg-levty-400/20"
            >
              🃏 Compartilhar esta sala
            </button>
          )}
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={Math.min(4, Math.max(1, text.split("\n").length))}
              className="input max-h-28 resize-none"
              placeholder={other ? `Mensagem para ${displayName(other)}` : "Mensagem para o time"}
              value={text}
              maxLength={2000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
            />
            <button className="btn-primary h-[38px] w-[38px] shrink-0 p-0" onClick={() => submit()} disabled={!text.trim() || sending} aria-label="Enviar">
              <IconSend size={17} />
            </button>
          </div>
        </div>
      ) : (
        <p className="border-t border-navy-700 p-3 text-center text-xs text-slate-500">
          {displayName(other)} ainda não criou conta.
        </p>
      )}
    </>
  );
}
