import { adminClient, isValidInviteCode } from "@/lib/server/admin";

/**
 * Cria a conta (Supabase Auth) e liga ao membro do time escolhido.
 * Só funciona com o TEAM_INVITE_CODE correto.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { code, memberId, nickname, email, password } = body as Record<string, string | undefined>;

  if (!isValidInviteCode(code)) {
    return Response.json({ error: "Código de convite inválido." }, { status: 403 });
  }
  if (!memberId || !email || !password || !nickname?.trim()) {
    return Response.json({ error: "Preencha todos os campos." }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ error: "A senha precisa ter pelo menos 6 caracteres." }, { status: 400 });
  }

  const admin = adminClient();
  const { data: member } = await admin.from("members").select("id, user_id").eq("id", memberId).maybeSingle();
  if (!member) return Response.json({ error: "Membro não encontrado." }, { status: 404 });
  if (member.user_id) return Response.json({ error: "Esse membro já tem conta. Faça login." }, { status: 409 });

  const { data: created, error } = await admin.auth.admin.createUser({
    email: email.trim().toLowerCase(),
    password,
    email_confirm: true,
  });
  if (error || !created.user) {
    const msg = error?.message?.includes("already") ? "Esse e-mail já está cadastrado." : error?.message;
    return Response.json({ error: msg ?? "Não foi possível criar a conta." }, { status: 400 });
  }

  // Liga o usuário ao membro (só se ainda estiver livre, para evitar corrida)
  const { data: linked } = await admin
    .from("members")
    .update({ user_id: created.user.id, nickname: nickname.trim().slice(0, 20) })
    .eq("id", memberId)
    .is("user_id", null)
    .select("id");

  if (!linked?.length) {
    await admin.auth.admin.deleteUser(created.user.id);
    return Response.json({ error: "Esse membro acabou de ser escolhido por outra pessoa." }, { status: 409 });
  }

  return Response.json({ ok: true });
}
