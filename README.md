# The Breach Files: Case 07, The Glasshouse Incident

An interactive cyber-forensics investigation. Players work through five stages, each scored on the server:

| Stage | Name                  | What the player does                                                             |
| ----- | --------------------- | -------------------------------------------------------------------------------- |
| 01    | Network Investigation | Correlate network, DNS, authentication and export records and write a report.    |
| 02    | Access Investigation  | Work out how the service identity obtained access and build an access timeline.  |
| 03    | Evidence Analysis     | Classify 14 artifacts, compare hashes and assess the claims made about them.     |
| 04    | Witness Investigation | Weigh six witness claims against the records and settle on a defensible account. |
| 05    | Incident Response     | Choose proportionate containment, prioritise sources and recommend a decision.   |

A stage unlocks when the one before it is passed. To pass, a player needs at least 60 points plus the key judgement for that stage (for example the correct conclusion in stage 01). Answer keys live only on the server (`src/server/answer-keys.ts`), so the browser never receives them. Free-text answers are checked for real content, so filler text does not score.

Progress is kept in the browser for players who are not signed in. Signed-in players have their scores saved in Supabase and appear on the leaderboard.

## Tech stack

- TanStack Start (React 19, file-based routing in `src/routes`) built with Vite
- Server functions in `src/api` and `src/server`, deployed as Vercel Functions through Nitro
- Supabase for accounts, progress, submissions and the leaderboard
- Tailwind CSS v4, Vitest for tests

## Run locally

Requirements: Node.js 22 or newer and npm.

```sh
npm ci
cp .env.example .env   # then fill in your Supabase values
npm run dev
```

The game also runs without Supabase. Sign-in and the leaderboard are then unavailable, and progress is kept on the device.

| Command            | Purpose                                    |
| ------------------ | ------------------------------------------ |
| `npm run dev`      | Start the dev server                       |
| `npm test`         | Run the test suite                         |
| `npm run lint`     | Run ESLint                                 |
| `npx tsc --noEmit` | Type check                                 |
| `npm run build`    | Production build (writes `.vercel/output`) |

## Deploy to Vercel with Supabase

### 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Open the SQL Editor and run the three files in `supabase/migrations` in date order. See [`supabase/README.md`](supabase/README.md).
3. Under Authentication, URL Configuration, set the Site URL to your production address (for example `https://your-app.vercel.app`) and add it to the Redirect URLs. Password reset emails link back to this address.

### 2. Create the Vercel project

1. In Vercel, choose Add New, Project, and import this repository.
2. The framework comes from `vercel.json` (TanStack Start). Keep the default install and build commands (`npm install`, `npm run build`).
3. Under Settings, General, use Node.js 22.x or newer.
4. Add these environment variables for Production and Preview. The values are in Supabase under Project Settings, API.

| Name                            | Value                                                     | Sent to the browser |
| ------------------------------- | --------------------------------------------------------- | ------------------- |
| `VITE_SUPABASE_URL`             | `https://<project-ref>.supabase.co`                       | Yes                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) or legacy anon key | Yes                 |
| `SUPABASE_URL`                  | The same project URL                                      | No                  |
| `SUPABASE_SECRET_KEY`           | Secret key (`sb_secret_...`) or legacy `service_role` key | No                  |

Use the bare project URL, without `/rest/v1` or a trailing slash. Never put the secret key in a `VITE_` variable, because those are bundled into the browser.

5. Deploy. `VITE_` values are read at build time, so redeploy after you change them.

### 3. Check the deployment

1. Open the site, sign up from **Investigator Login**, and confirm the email if your Supabase project requires it.
2. Pass stage 01 and open **Leaderboard**. Your callsign should appear with a score.
3. If the leaderboard says it is unavailable, read the function logs in Vercel for the Supabase error, and check that the migrations ran and `SUPABASE_SECRET_KEY` is set.

## Administrator response review

The **Admin Responses** view lists participant submissions. Only accounts whose `public.profiles.role` is `admin` can see it, and the server checks that role on every request.

To create an administrator, sign up normally, then run this in the Supabase SQL Editor with that account's email:

```sql
UPDATE public.profiles AS p
SET role = 'admin'
FROM auth.users AS u
WHERE u.id = p.id
  AND lower(u.email) = lower('admin@example.com');
```

Sign in again and **Admin Responses** appears in the navigation, with username search, stage filters, paging, submitted answers and score breakdowns. Only submissions made while signed in are recorded.

## Project layout

```
src/routes/       Pages (index.tsx holds the dashboard and stage 01)
src/components/   Stages 02-05, leaderboard, sign-in and admin views
src/lib/          Case data shown to players (no answers) and the Supabase browser client
src/server/       Answer keys, scoring, validators and the Supabase server client (server only)
src/api/          Server functions called from the browser
supabase/         Database migrations
src/test/         Vitest tests
```
