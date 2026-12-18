"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import type { Objective, Sprint, Story, Vote } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam, useTeamEvent, type RoomOp } from "../providers/TeamProvider";

export type RoomData = {
  sprint: Sprint;
  stories: Story[];
  votes: Vote[];
  objectives: Objective[];
};

export const COUNTDOWN_MS = 1200;

/** Por quanto tempo uma mudança aplicada na hora "sobrevive" a um recarregamento que ainda não a contém */
const OVERLAY_MS = 5000;

/** Aplica uma mudança (idempotente: aplicar de novo dá o mesmo resultado) */
function applyOp(d: RoomData, op: RoomOp, sprintId: string): RoomData {
  if (op.kind === "sprint") return { ...d, sprint: { ...d.sprint, ...op.fields } };
  if (op.kind === "story") {
    return { ...d, stories: d.stories.map((s) => (s.id === op.storyId ? { ...s, ...op.fields } : s)) };
  }
  // voto: um por pessoa por rodada (chave card + pessoa + rodada)
  const rest = d.votes.filter((v) => !(v.story_id === op.storyId && v.member_id === op.memberId && v.round === op.round));
  if (op.value == null) return { ...d, votes: rest };
  const prev = d.votes.find((v) => v.story_id === op.storyId && v.member_id === op.memberId && v.round === op.round);
  return {
    ...d,
    votes: [
      ...rest,
      {
        id: prev?.id ?? `tmp-${op.storyId}-${op.memberId}-${op.round}`,
        sprint_id: sprintId,
        story_id: op.storyId,
        member_id: op.memberId,
        round: op.round,
        value: op.value,
        created_at: prev?.created_at ?? new Date().toISOString(),
      },
    ],
  };
}

async function fetchRoom(sprintId: string): Promise<RoomData | null> {
  const sb = getSupabase();
  const [s, st, v, o] = await Promise.all([
    sb.from("sprints").select("*").eq("id", sprintId).maybeSingle(),
    sb.from("stories").select("*").eq("sprint_id", sprintId).order("position").order("created_at"),
    sb.from("votes").select("*").eq("sprint_id", sprintId),
    sb.from("sprint_objectives").select("*").eq("sprint_id", sprintId).order("position").order("created_at"),
  ]);
  if (!s.data) return null;
  return {
    sprint: s.data as Sprint,
    stories: (st.data as Story[]) ?? [],
    votes: (v.data as Vote[]) ?? [],
    objectives: (o.data as Objective[]) ?? [],
  };
}

/**
 * Estado da sala (sprint). O banco é a fonte da verdade, mas para ser instantâneo:
 *  - votos, revelar, nova rodada, salvar estimativa… vão direto pelo canal (RoomOp) e todos aplicam na hora;
 *  - quem fez grava no banco e depois manda "sync"; os outros recarregam só para conferir;
 *  - as mudanças recentes ficam num "overlay" para um recarregamento antigo não desfazê-las (sem piscar).
 */
export function useRoom(sprintId: string) {
  const { me } = useAuth();
  const { send } = useTeam();
  const [data, setData] = useState<RoomData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const loadSeq = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overlay = useRef<{ at: number; op: RoomOp }[]>([]);
  const countdownTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    return fetchRoom(sprintId).then((room) => {
      if (seq !== loadSeq.current) return; // resposta antiga, ignora
      if (!room) return setNotFound(true);
      // reaplica as mudanças recentes que o banco talvez ainda não tenha
      const now = Date.now();
      overlay.current = overlay.current.filter((o) => now - o.at < OVERLAY_MS);
      setData(overlay.current.reduce((d, o) => applyOp(d, o.op, sprintId), room));
    });
  }, [sprintId]);

  /** Aplica uma mudança aqui (e guarda no overlay) */
  const applyLocal = useCallback(
    (op: RoomOp) => {
      overlay.current.push({ at: Date.now(), op });
      setData((d) => (d ? applyOp(d, op, sprintId) : d));
    },
    [sprintId],
  );

  const scheduleLoad = useCallback(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(load, 80);
  }, [load]);

  useEffect(() => {
    scheduleLoad();
    const onVisible = () => document.visibilityState === "visible" && scheduleLoad();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [load, scheduleLoad]);

  useTeamEvent((e) => {
    // quem mudou já está com os dados certos: não precisa recarregar
    if (e.type === "sync" && (e.sprintId === null || e.sprintId === sprintId) && e.from !== me.id) scheduleLoad();
    if (e.type === "room" && e.sprintId === sprintId) applyLocal(e.op);
    // 3-2-1 e revela no mesmo instante para todos (o fim da contagem e as cartas viram juntos)
    if (e.type === "countdown" && e.sprintId === sprintId) {
      countdownTimers.current.forEach(clearTimeout);
      const step = COUNTDOWN_MS / 3;
      setCountdown(3);
      countdownTimers.current = [
        setTimeout(() => setCountdown(2), step),
        setTimeout(() => setCountdown(1), step * 2),
        setTimeout(() => {
          applyLocal({ kind: "story", storyId: e.storyId, fields: { revealed: true } });
          setCountdown(null);
        }, COUNTDOWN_MS),
      ];
    }
  });
  useEffect(() => () => countdownTimers.current.forEach(clearTimeout), []);

  /** Avisa todo mundo para conferir no banco */
  const commit = useCallback(async () => {
    send({ type: "sync", sprintId, from: me.id });
  }, [send, sprintId, me.id]);

  /** Manda a mudança pelo canal: aplica aqui e nos outros na hora */
  const emit = useCallback((op: RoomOp) => send({ type: "room", sprintId, op }), [send, sprintId]);

  const patch = useCallback((fn: (d: RoomData) => RoomData) => setData((d) => (d ? fn(d) : d)), []);

  const story = useMemo(
    () => data?.stories.find((s) => s.id === data.sprint.current_story_id) ?? null,
    [data],
  );

  const roundVotes = useMemo(
    () => (story && data ? data.votes.filter((v) => v.story_id === story.id && v.round === story.round) : []),
    [data, story],
  );

  // ------------------------------------------------------------------
  // Ações
  // ------------------------------------------------------------------
  const sb = getSupabase;

  const vote = useCallback(
    async (value: string) => {
      if (!story || story.revealed) return;
      const mine = roundVotes.find((v) => v.member_id === me.id);
      const key = { storyId: story.id, round: story.round, memberId: me.id };
      if (mine?.value === value) {
        // clicar de novo na mesma carta = tirar o voto
        emit({ kind: "vote", ...key, value: null });
        await sb()
          .from("votes")
          .delete()
          .match({ story_id: story.id, member_id: me.id, round: story.round });
      } else {
        emit({ kind: "vote", ...key, value });
        await sb()
          .from("votes")
          .upsert(
            { sprint_id: sprintId, story_id: story.id, member_id: me.id, round: story.round, value },
            { onConflict: "story_id,member_id,round" },
          );
      }
      commit();
    },
    [story, roundVotes, me.id, emit, sb, sprintId, commit],
  );

  const reveal = useCallback(async () => {
    if (!story) return;
    // a contagem (aqui e nos outros) já revela no fim; o banco grava em paralelo, sem atrasar ninguém
    send({ type: "countdown", sprintId, storyId: story.id, from: me.id });
    await sb().from("stories").update({ revealed: true }).eq("id", story.id);
    commit();
  }, [story, send, sprintId, me.id, sb, commit]);

  const newRound = useCallback(
    async (target?: Story) => {
      const s = target ?? story;
      if (!s) return;
      const next = { revealed: false, round: s.round + 1 };
      emit({ kind: "story", storyId: s.id, fields: next });
      await sb().from("stories").update(next).eq("id", s.id);
      commit();
    },
    [story, emit, sb, commit],
  );

  const setCurrent = useCallback(
    async (storyId: string | null) => {
      emit({ kind: "sprint", fields: { current_story_id: storyId } });
      await sb().from("sprints").update({ current_story_id: storyId }).eq("id", sprintId);
      commit();
    },
    [emit, sb, sprintId, commit],
  );

  const selectStory = useCallback(
    async (target: Story) => {
      // card já estimado ou revelado → abre nova rodada para votar de novo
      if (target.status === "estimated" || target.revealed) {
        const next = { revealed: false, round: target.round + 1 };
        emit({ kind: "story", storyId: target.id, fields: next });
        await sb().from("stories").update(next).eq("id", target.id);
      }
      await setCurrent(target.id);
    },
    [emit, sb, setCurrent],
  );

  const saveEstimate = useCallback(
    async (value: string) => {
      if (!story || !data) return;
      const fields = {
        status: "estimated" as const,
        final_estimate: value,
        revealed: true,
        estimated_at: new Date().toISOString(),
      };
      const nextStory =
        data.stories.find((s) => s.status === "pending" && s.id !== story.id && s.position > story.position) ??
        data.stories.find((s) => s.status === "pending" && s.id !== story.id) ??
        null;
      emit({ kind: "story", storyId: story.id, fields });
      emit({ kind: "sprint", fields: { current_story_id: nextStory?.id ?? null } });
      // as duas gravações em paralelo
      await Promise.all([
        sb().from("stories").update(fields).eq("id", story.id),
        sb().from("sprints").update({ current_story_id: nextStory?.id ?? null }).eq("id", sprintId),
      ]);
      commit();
    },
    [story, data, emit, sb, sprintId, commit],
  );

  const addStories = useCallback(
    async (titles: string[], startVoting = false) => {
      if (!data || !titles.length) return;
      const base = data.stories.reduce((m, s) => Math.max(m, s.position), -1) + 1;
      const { data: rows } = await sb()
        .from("stories")
        .insert(titles.map((title, i) => ({ sprint_id: sprintId, title: title.slice(0, 200), position: base + i })))
        .select();
      if (rows?.length && (startVoting || !data.sprint.current_story_id)) {
        await sb().from("sprints").update({ current_story_id: rows[0].id }).eq("id", sprintId);
      }
      await load();
      commit();
    },
    [data, sb, sprintId, load, commit],
  );

  const updateStory = useCallback(
    async (id: string, fields: Partial<Pick<Story, "title" | "link" | "final_estimate" | "status">>) => {
      emit({ kind: "story", storyId: id, fields });
      await sb().from("stories").update(fields).eq("id", id);
      commit();
    },
    [emit, sb, commit],
  );

  const deleteStory = useCallback(
    async (id: string) => {
      patch((d) => ({
        ...d,
        sprint: d.sprint.current_story_id === id ? { ...d.sprint, current_story_id: null } : d.sprint,
        stories: d.stories.filter((s) => s.id !== id),
      }));
      await sb().from("stories").delete().eq("id", id);
      commit();
    },
    [patch, sb, commit],
  );

  const updateSprint = useCallback(
    async (fields: Partial<Sprint>) => {
      // aqui na hora; para os outros só depois que o banco aceitar (se falhar, ninguém vê a mudança)
      const op: RoomOp = { kind: "sprint", fields };
      applyLocal(op);
      const { error } = await sb().from("sprints").update(fields).eq("id", sprintId);
      if (error) {
        overlay.current = overlay.current.filter((o) => o.op !== op);
        await load(); // desfaz a mudança otimista
        return error;
      }
      emit(op);
      commit();
      return null;
    },
    [applyLocal, emit, sb, sprintId, commit, load],
  );

  const addObjective = useCallback(
    async (title: string) => {
      if (!data) return;
      const position = data.objectives.reduce((m, o) => Math.max(m, o.position), -1) + 1;
      await sb().from("sprint_objectives").insert({ sprint_id: sprintId, title, position });
      await load();
      commit();
    },
    [data, sb, sprintId, load, commit],
  );

  const updateObjective = useCallback(
    async (id: string, fields: Partial<Pick<Objective, "title" | "done">>) => {
      patch((d) => ({ ...d, objectives: d.objectives.map((o) => (o.id === id ? { ...o, ...fields } : o)) }));
      await sb().from("sprint_objectives").update(fields).eq("id", id);
      commit();
    },
    [patch, sb, commit],
  );

  const deleteObjective = useCallback(
    async (id: string) => {
      patch((d) => ({ ...d, objectives: d.objectives.filter((o) => o.id !== id) }));
      await sb().from("sprint_objectives").delete().eq("id", id);
      commit();
    },
    [patch, sb, commit],
  );

  return {
    data,
    notFound,
    story,
    roundVotes,
    countdown,
    actions: {
      vote,
      reveal,
      newRound,
      selectStory,
      setCurrent,
      saveEstimate,
      addStories,
      updateStory,
      deleteStory,
      updateSprint,
      addObjective,
      updateObjective,
      deleteObjective,
    },
  };
}

export type RoomActions = ReturnType<typeof useRoom>["actions"];
