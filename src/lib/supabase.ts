import { createClient } from "@supabase/supabase-js";
import { getEnv, isSupabaseConfigured } from "./env";

const env = getEnv();

/**
 * `createClient` throws if the URL is blank, and this module is imported by the
 * auth hooks that nearly every page pulls in - so throwing here would take the
 * entire site down over one missing variable. When the config is absent we
 * build the client against an unroutable placeholder instead: public pages keep
 * working, and Supabase-backed calls fail as ordinary handled errors.
 */
const configured = isSupabaseConfigured();

export const supabaseConfigured = configured;

export const supabase = createClient(
  configured ? env.VITE_SUPABASE_URL : "https://unconfigured.invalid",
  configured ? env.VITE_SUPABASE_ANON_KEY : "unconfigured",
  {
    auth: {
      /**
       * PKCE: Google sends back a one-time code that only this browser can
       * redeem. The default implicit flow put the access and refresh tokens in
       * the URL fragment, where history, extensions and error reports could
       * see them, and let a crafted link sign a visitor into someone else's
       * account.
       */
      flowType: "pkce",
      persistSession: configured,
      autoRefreshToken: configured,
      detectSessionInUrl: configured,
    },
  },
);

/**
 * Forget the Supabase (Google) session in this browser.
 *
 * Supabase is only used to prove a Google identity once; the app's own token
 * is what keeps someone signed in. Leaving the Supabase session behind meant
 * that on a shared computer the next person to open /auth/callback was signed
 * straight in as the previous user. "local" clears this browser only, without
 * signing the person out of their other devices. Never throws.
 */
export function endSupabaseSession(): void {
  if (!configured) return;
  try {
    void supabase.auth.signOut({ scope: "local" }).catch(() => {
      /* nothing useful to do; the stored session is cleared regardless */
    });
  } catch {
    /* never let sign-out cleanup throw into app code */
  }
}
