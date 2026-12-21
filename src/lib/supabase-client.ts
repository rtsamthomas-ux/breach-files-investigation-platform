import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isPlaceholderValue, normalizeSupabaseUrl } from "./supabase-url";

const supabaseUrl = normalizeSupabaseUrl(import.meta.env["VITE_SUPABASE_URL"]);

// Modern publishable key (sb_publishable_...) or the legacy anon key.
const supabasePublishableKey =
  import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  import.meta.env["VITE_SUPABASE_ANON_KEY"] ||
  "";

export const isSupabaseConfigured = Boolean(
  supabaseUrl && !isPlaceholderValue(supabaseUrl) && !isPlaceholderValue(supabasePublishableKey),
);

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }

  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return clientInstance;
}
