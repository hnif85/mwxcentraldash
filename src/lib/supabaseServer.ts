import { createClient } from "@supabase/supabase-js";

export function supabaseServerClient(options: { serviceRole?: boolean } = {}) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const useService = options.serviceRole ?? true;

  if (!supabaseUrl) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL for server client.");
  }

  const key = useService ? serviceKey : serviceKey || anonKey;
  if (!key) {
    throw new Error(
      useService
        ? "Missing SUPABASE_SERVICE_ROLE_KEY for server operations (upsert/sync)."
        : "Missing Supabase key; set SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return createClient(supabaseUrl, key, {
    auth: {
      persistSession: false,
    },
  });
}
