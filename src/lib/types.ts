export type Member = {
  id: string;
  full_name: string;
  nickname: string | null;
  user_id: string | null;
  color: string;
  card_theme: string;
  avatar_url: string | null;
};

export type Sprint = {
  id: string;
  name: string;
  goal: string | null;
  target_points: number | null;
  start_date: string | null;
  end_date: string | null;
  deck: string;
  status: "active" | "closed";
  current_story_id: string | null;
  timer_ends_at: string | null;
  created_by: string | null;
  created_at: string;
  closed_at: string | null;
  /** Quando clicaram em "Concluir votação" (migration 005). null/undefined = planejamento em andamento */
  planning_done_at?: string | null;
};

export type Objective = {
  id: string;
  sprint_id: string;
  title: string;
  done: boolean;
  position: number;
};

export type Story = {
  id: string;
  sprint_id: string;
  title: string;
  link: string | null;
  status: "pending" | "estimated";
  revealed: boolean;
  round: number;
  final_estimate: string | null;
  position: number;
  created_at: string;
  estimated_at: string | null;
};

export type Vote = {
  id: string;
  sprint_id: string;
  story_id: string;
  member_id: string;
  round: number;
  value: string;
  created_at: string;
};

/** Único usuário que pode excluir sprints (o banco garante a mesma regra — migração 003). */
export const ADMIN_FULL_NAME = "Caio Gomes";
export const isAdmin = (m: Pick<Member, "full_name"> | null | undefined) => m?.full_name === ADMIN_FULL_NAME;

export function displayName(m: Pick<Member, "nickname" | "full_name"> | null | undefined) {
  if (!m) return "?";
  return m.nickname?.trim() || m.full_name.split(" ")[0];
}

export function initials(m: Pick<Member, "nickname" | "full_name">) {
  return displayName(m).slice(0, 1).toUpperCase();
}

export type ChatMessage = {
  id: string;
  sender_id: string;
  /** null = chat geral do time */
  recipient_id: string | null;
  body: string;
  created_at: string;
};
