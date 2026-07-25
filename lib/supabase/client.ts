import { createClient } from "@supabase/supabase-js";

// Browser client — anon key only. Used by the dashboard/UI for reads and
// Realtime subscriptions. RLS on every patient table means anon can read
// but never write; all mutations go through supabaseAdmin on the server.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
