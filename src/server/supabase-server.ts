import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isPlaceholderValue, normalizeSupabaseUrl } from "../lib/supabase-url";

// The secret / service-role key must NEVER be exposed to the browser or prefixed with VITE_.
const supabaseUrl = normalizeSupabaseUrl(
  process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"],
);

// Modern secret key (sb_secret_...) or the legacy service_role key.
const supabaseSecretKey =
  process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";

const isSecretKeyConfigured = Boolean(
  supabaseUrl && !isPlaceholderValue(supabaseUrl) && !isPlaceholderValue(supabaseSecretKey),
);

let adminClient: SupabaseClient | null = null;

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSecretKeyConfigured) {
    return null;
  }

  if (!adminClient) {
    adminClient = createClient(supabaseUrl, supabaseSecretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return adminClient;
}

export function isServerSupabaseReady(): boolean {
  return isSecretKeyConfigured;
}
