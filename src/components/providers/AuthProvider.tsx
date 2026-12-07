"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Member } from "@/lib/types";
import { AuthScreen } from "../AuthScreen";
import { Logo } from "../ui/Icons";

type AuthCtx = {
  session: Session;
  me: Member;
  members: Member[];
  memberById: (id: string | null | undefined) => Member | undefined;
  refreshMembers: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth fora do AuthProvider");
  return v;
}

function Splash({ text }: { text?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div className="animate-pulse">
        <Logo size={56} />
      </div>
      {text && <p className="max-w-md text-center text-sm text-slate-400">{text}</p>}
    </div>
  );
}

async function fetchMembers() {
  const { data } = await getSupabase().from("members").select("*").order("full_name");
  return (data as Member[]) ?? [];
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<{ userId: string; members: Member[] } | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  const refreshMembers = useCallback(async () => {
    if (!userId) return;
    const members = await fetchMembers();
    setLoaded({ userId, members });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    fetchMembers().then((members) => alive && setLoaded({ userId, members }));
    return () => {
      alive = false;
    };
  }, [userId]);

  const members = loaded && loaded.userId === userId ? loaded.members : null;

  const value = useMemo<AuthCtx | null>(() => {
    if (!session || !members) return null;
    const me = members.find((m) => m.user_id === session.user.id);
    if (!me) return null;
    return {
      session,
      me,
      members,
      memberById: (id) => members.find((m) => m.id === id),
      refreshMembers,
      signOut: async () => {
        await getSupabase().auth.signOut();
      },
    };
  }, [session, members, refreshMembers]);

  if (!isSupabaseConfigured) {
    return (
      <Splash text="Supabase não configurado. Crie o arquivo .env.local com NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (veja o README)." />
    );
  }
  if (session === undefined) return <Splash />;
  if (!session) return <AuthScreen />;
  if (!members) return <Splash />;
  if (!value) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <Logo size={56} />
        <p className="text-slate-300">Sua conta não está ligada a nenhum membro do time.</p>
        <button className="btn-outline" onClick={() => getSupabase().auth.signOut()}>
          Sair
        </button>
      </div>
    );
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
