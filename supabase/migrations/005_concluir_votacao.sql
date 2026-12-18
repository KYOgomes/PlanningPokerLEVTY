-- =====================================================================
-- "Concluir votação": marca quando o planejamento da sprint terminou.
-- A sprint continua ativa até a data final; "Encerrar sprint" só aparece
-- depois dela. null = planejamento em andamento. Pode rodar de novo.
-- =====================================================================

alter table public.sprints
  add column if not exists planning_done_at timestamptz;
