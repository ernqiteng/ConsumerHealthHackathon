import { createClient } from "@supabase/supabase-js";

// Browser client — anon key only. RLS gates every read; there are no
// anon write policies, so mutations from here will always fail (by design).
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
