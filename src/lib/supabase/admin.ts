import { createClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase Admin client using SUPABASE_SERVICE_ROLE_KEY.
 * NEVER import this file in client components.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
