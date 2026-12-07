"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import type { Objective, Sprint, Story, Vote } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam, useTeamEvent } from "../providers/TeamProvider";

export type RoomData = {
  sprint: Sprint;
  stories: Story[];
  votes: Vote[];
  objectives: Objective[];
};

export const COUNTDOWN_MS = 1200;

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
 * Estado da sala (sprint). O banco é a fonte da verdade; depois de cada
 * alteração mandamos um "sync" pelo canal realtime e todos recarregam.
 */
export function useRoom(sprintId: string) {
  const { me } = useAuth();
  const { send } = useTeam();
  const [data, setData] = useState<RoomData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const loadSeq = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    return fetchRoom(sprintId).then((room) => {
      if (seq !== loadSeq.current) return; // resposta antiga, ignora
      if (room) setData(room);
      else setNotFound(true);
    });
  }, [sprintId]);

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
    if (e.type === "sync" && (e.sprintId === null || e.sprintId === sprintId)) scheduleLoad();
  });

  /** Recarrega e avisa todo mundo */
  const commit = useCallback(async () => {
    send({ type: "sync", sprintId });
  }, [send, sprintId]);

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
      if (mine?.value === value) {
        // clicar de novo na mesma carta = tirar o voto
        patch((d) => ({ ...d, votes: d.votes.filter((v) => v.id !== mine.id) }));
        await sb().from("votes").delete().eq("id", mine.id);
      } else {
        const optimistic: Vote = {
          id: mine?.id ?? `tmp-${Date.now()}`,
          sprint_id: sprintId,
          story_id: story.id,
          member_id: me.id,
          round: story.round,
          value,
          created_at: new Date().toISOString(),
        };
        patch((d) => ({ ...d, votes: [...d.votes.filter((v) => v.id !== optimistic.id), optimistic] }));
        await sb()
          .from("votes")
          .upsert(
            { sprint_id: sprintId, story_id: story.id, member_id: me.id, round: story.round, value },
            { onConflict: "story_id,member_id,round" },
          );
      }
      commit();
    },
    [story, roundVotes, me.id, patch, sb, sprintId, commit],
  );

  const reveal = useCallback(async () => {
    if (!story) return;
    send({ type: "countdown", sprintId, storyId: story.id, from: me.id });
    await new Promise((r) => setTimeout(r, COUNTDOWN_MS));
    patch((d) => ({ ...d, stories: d.stories.map((s) => (s.id === story.id ? { ...s, revealed: true } : s)) }));
    await sb().from("stories").update({ revealed: true }).eq("id", story.id);
    commit();
  }, [story, send, sprintId, me.id, patch, sb, commit]);

  const newRound = useCallback(
    async (target?: Story) => {
      const s = target ?? story;
      if (!s) return;
      const next = { revealed: false, round: s.round + 1 };
      patch((d) => ({ ...d, stories: d.stories.map((x) => (x.id === s.id ? { ...x, ...next } : x)) }));
      await sb().from("stories").update(next).eq("id", s.id);
      commit();
    },
    [story, patch, sb, commit],
  );

  const setCurrent = useCallback(
    async (storyId: string | null) => {
      patch((d) => ({ ...d, sprint: { ...d.sprint, current_story_id: storyId } }));
      await sb().from("sprints").update({ current_story_id: storyId }).eq("id", sprintId);
      commit();
    },
    [patch, sb, sprintId, commit],
  );

  const selectStory = useCallback(
    async (target: Story) => {
      // card já estimado ou revelado → abre nova rodada para votar de novo
      if (target.status === "estimated" || target.revealed) {
        const next = { revealed: false, round: target.round + 1 };
        patch((d) => ({ ...d, stories: d.stories.map((x) => (x.id === target.id ? { ...x, ...next } : x)) }));
        await sb().from("stories").update(next).eq("id", target.id);
      }
      await setCurrent(target.id);
    },
    [patch, sb, setCurrent],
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
      patch((d) => ({
        ...d,
        sprint: { ...d.sprint, current_story_id: nextStory?.id ?? null },
        stories: d.stories.map((s) => (s.id === story.id ? { ...s, ...fields } : s)),
      }));
      await sb().from("stories").update(fields).eq("id", story.id);
      await sb().from("sprints").update({ current_story_id: nextStory?.id ?? null }).eq("id", sprintId);
      commit();
    },
    [story, data, patch, sb, sprintId, commit],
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
      patch((d) => ({ ...d, stories: d.stories.map((s) => (s.id === id ? { ...s, ...fields } : s)) }));
      await sb().from("stories").update(fields).eq("id", id);
      commit();
    },
    [patch, sb, commit],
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
      patch((d) => ({ ...d, sprint: { ...d.sprint, ...fields } }));
      await sb().from("sprints").update(fields).eq("id", sprintId);
      commit();
    },
    [patch, sb, sprintId, commit],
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
