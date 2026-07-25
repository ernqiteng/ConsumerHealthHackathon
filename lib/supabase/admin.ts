import { createClient } from "@supabase/supabase-js";

// Server-only client — service role key, bypasses RLS. This is the only
// client allowed to write to actions/medication_logs/etc. Never import this
// from a client component.
//
// NOTE: we deliberately do NOT use the `server-only` package here. It only
// throws correctly inside Next.js's bundler (which sets a "react-server"
// resolution condition); in a plain Node/tsx process — which is how every
// engine test script in this repo runs — it throws unconditionally on
// import, breaking every test script. `typeof window` is a weaker guard
// (runtime, not build-time) but it's honest in both environments: `window`
// is genuinely undefined in Node scripts AND in Next.js Server Components,
// and defined only in a real browser.
if (typeof window !== "undefined") {
  throw new Error("lib/supabase/admin.ts (service role) must never be imported into client-side code");
}
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
);
