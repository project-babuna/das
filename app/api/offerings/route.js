import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data, error } = await supabaseAdmin.from("offerings")
    .select("id,title,amount,currency,available").gt("amount", 0);
  if (error) return Response.json({ message: "Catalog unavailable." }, { status: 503 });
  return Response.json({ offerings: data });
}
