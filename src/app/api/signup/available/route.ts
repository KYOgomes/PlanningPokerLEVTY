import { adminClient, isValidInviteCode } from "@/lib/server/admin";

/** Com o código certo, devolve os membros do time que ainda não criaram conta. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (!isValidInviteCode(body.code)) {
    return Response.json({ error: "Código de convite inválido." }, { status: 403 });
  }
  const { data, error } = await adminClient()
    .from("members")
    .select("id, full_name, color")
    .is("user_id", null)
    .order("full_name");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ members: data });
}
