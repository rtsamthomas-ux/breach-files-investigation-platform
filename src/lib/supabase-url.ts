/**
 * Supabase clients need the bare project URL (https://<ref>.supabase.co).
 * Values copied from the dashboard's REST section often end in /rest/v1/,
 * which makes every request fail with "Invalid path specified in request URL".
 */
export function normalizeSupabaseUrl(value: string | undefined | null): string {
  return (value ?? "")
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export function isPlaceholderValue(value: string | undefined | null): boolean {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length === 0 ||
    normalized.includes("placeholder") ||
    normalized.includes("your-project-ref") ||
    /^your-[a-z-]*key$/.test(normalized)
  );
}
