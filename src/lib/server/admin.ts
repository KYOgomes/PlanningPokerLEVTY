import "server-only";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // chave "secret" (nova) ou "service_role" (legada)
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Faltou NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Compara o código digitado com TEAM_INVITE_CODE sem vazar tempo de comparação. */
export function isValidInviteCode(code: unknown): boolean {
  const expected = process.env.TEAM_INVITE_CODE;
  if (!expected || typeof code !== "string") return false;
  const a = Buffer.from(code.trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
