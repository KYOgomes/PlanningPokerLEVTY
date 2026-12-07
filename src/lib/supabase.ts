"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// chave "publishable" (nova) ou "anon" (legada)
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Cliente único do Supabase no navegador (sessão salva no localStorage). */
export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(url!, key!, {
      realtime: { params: { eventsPerSecond: 30 } },
    });
  }
  return client;
}
