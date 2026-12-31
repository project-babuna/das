"use client";

import { createClient } from "@supabase/supabase-js";

let client;
export function learnerAuth() {
  if (!client) {
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!key) throw new Error("Email sign-in is currently unavailable.");
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
      auth: { detectSessionInUrl: false, storageKey: "das-learner" },
    });
  }
  return client.auth;
}

export async function learnerHeaders() {
  const { data, error } = await learnerAuth().getSession();
  if (error || !data.session) return {};
  return { Authorization: "Bearer " + data.session.access_token };
}
