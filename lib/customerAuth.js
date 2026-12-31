import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function verifiedIdentity(request) {
  const bearer = request.headers.get("authorization");
  if (!bearer?.startsWith("Bearer ")) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(bearer.slice(7));
  const user = data?.user;
  if (error || !user?.email_confirmed_at || !user.email || user.is_anonymous) return null;
  return { id: user.id, email: user.email.trim().toLowerCase() };
}
