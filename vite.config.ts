// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// The Vercel Supabase integration sets SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or
// SUPABASE_ANON_KEY) but not the VITE_ names the browser client reads. Both values are
// public by design, so reuse them when the VITE_ variables are not set. The secret key is
// never copied here.
process.env["VITE_SUPABASE_URL"] ||= process.env["SUPABASE_URL"] ?? "";
process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||=
  process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"] ?? "";

// This application is deployed to Vercel, so Nitro must emit Vercel's
// deployment output rather than a Cloudflare worker bundle.
const nitroOptions = {
  preset: "vercel" as const,
};

export default defineConfig({
  nitro: nitroOptions,
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
