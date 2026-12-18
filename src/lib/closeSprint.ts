import type { Sprint } from "./types";

/** Dias até o fim da sprint (0 = hoje é o último dia; negativo = já passou). null = sem data final. */
export function daysUntilEnd(end: string | null) {
  if (!end) return null;
  const ms = new Date(`${end}T23:59:59`).getTime() - Date.now();
  return Math.ceil(ms / 86400000) - 1;
}

const br = (d: string) => d.split("-").reverse().join("/");

/**
 * Pede confirmação para encerrar. Se a data final ainda não passou, pergunta de novo
 * ("ainda não chegou no fim, é isso mesmo?"). Devolve true se pode encerrar.
 */
export function confirmCloseSprint(sprint: Sprint) {
  if (!confirm(`Encerrar a "${sprint.name}"?\n\nEla sai do lobby e vai para o histórico (dá para reativar depois).`)) return false;
  const left = daysUntilEnd(sprint.end_date);
  if (left != null && left >= 0 && sprint.end_date) {
    const quando = left === 0 ? "hoje é o último dia" : `ainda falta${left > 1 ? "m" : ""} ${left} dia${left > 1 ? "s" : ""}`;
    return confirm(`A sprint vai até ${br(sprint.end_date)} e ${quando}.\n\nÉ isso mesmo? Encerrar antes do fim?`);
  }
  return true;
}

/** Campos para gravar ao encerrar */
export const closeFields = (): Partial<Sprint> => ({
  status: "closed",
  closed_at: new Date().toISOString(),
  current_story_id: null,
  timer_ends_at: null,
});
