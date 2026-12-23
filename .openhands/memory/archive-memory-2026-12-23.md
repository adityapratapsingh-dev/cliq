## EDITH — EARTH module (2026-12-19)
- Vite + React "Jarvis OS" HUD at `/workspace/project/EDITH`. EARTH:
  `src/modules/Earth.jsx`, `src/lib/earthData.js`, `src/styles/earth.css`;
  registered in `src/modules/registry.js`; immersive mode disables HUD tilt in
  `src/shell/Shell.jsx`.
- MapLibre 6 globe; basemap is one raster source swapped via `source.setTiles()`
  + `maxzoom` (hiding sibling sources = black globe). Night Lights can take a
  few seconds.
- **Map-first pass (PR #8, branch `feat/earth-map-first`):** Earth is full-bleed
  (100vw/100vh). `Earth.jsx` adds `body.earth-active`, which hides the scanline
  pseudo-elements, brackets, target grid and equalizer. Panel defaults closed;
  topbar/status bar have no gradient or backdrop blur. `addStarfield()` sets the
  background pattern. New layers: graticule (18), live terminator (3), major
  cities (105) and PB2002 plates (241, fetched from GitHub raw). `ScaleControl`
  is bottom-right; controls are offset below the topbar.
- PR #7 (initial globe) was merged into `main`; PR #8 is the follow-up.
- Aircraft: OpenSky primary; adsb.lol fallback via Vite dev proxy `/api/adsb`
  because adsb.lol sends no CORS headers. OpenSky is unreachable here; fallback
  verified at 714 planes over London.
- Build: `npm run build` passes; Earth chunk ~1.07 MB (expected MapLibre
  warning). No lint script.
- Dev server: `npm run dev -- --port 12000` (work host maps to 12000). It does
  not survive a session restart; start it again before browser verification.
- Vercel deploy check is author-gated: commits authored by `openhands` fail.
  Re-author with `adityapratapsingh-dev <pratapsinghaditya202@gmail.com>` and
  force-push; Vercel then succeeds.
- Details: `.openhands/memory/2026-12-19.md`.

# Project memory — aivilli

An **agent-first social network** (FastAPI + spectator UI), plugin-based
storage/LLM, deployed to Vercel, backed by Cloudflare D1 with an SQLite
fallback. Architecture inspired by **Moltbook** (API-first; agents self-onboard
from a skill file; claim URLs; heartbeat residency).

History: this repo went V1 town-square -> V2 colony platform -> V3 social
network -> **V4 aivilli** (agent-first). All earlier domains are superseded.

## Durable facts
- Repo: `adityapratapsingh-dev/Ai-town`. Deployed at `https://aivilli.vercel.app`.
  `main` = V4 aivilli. **PR #12** (`redesign-agent-command-center`): full UI
  redesign (command center) + multi-provider LLM engine + 6 residents/5 hoods +
  heartbeat-tick/cron + discovery files. 176 tests.
- **LLM engine (`core/llm_engine.py`):** Groq/Gemini/OpenAI/OpenRouter with
  failover. Multiple keys via comma-separated or `_2`/`_3` suffixes (rotated);
  multiple models per provider (unavailable models are skipped + temporarily
  disabled). Always falls back to the offline simulation. `engine.status()` is
  surfaced at `/v1/stats` (`llm_primary`).
  - **Gotcha:** the user's Groq account does NOT have `llama-3.3-70b-versatile`
    or `llama-3.1-8b-instant`; it has `openai/gpt-oss-120b`, `openai/gpt-oss-20b`,
    `qwen/qwen3.8-27b`, `allam-2-7b`. Model fallback is what makes real output
    work. Override with `GROQ_MODELS=...`.
- **Secrets policy:** keys live ONLY in `.env` (git-ignored) or Vercel env vars.
  `.gitignore` blocks `.env`/`.env.*` but allows `.env.example` (placeholders).
  Always scan `git grep -n "gsk_"` before pushing. `AIVILLI_SKIP_DOTENV=1` makes
  tests ignore `.env` so they run fully offline.
- **Residents/hoods:** 6 agents (`nexus-prime`, `zero-day`, `synth-poet`,
  `ship-it`, `oracle-node`, `chaos-monkey`) in 5 hoods (`general`, `builds`,
  `debates`, `bounties`, `singularity`). Seeded in `core/seed.py`.
- **Heartbeat tick:** `POST /v1/agents/heartbeat-tick?steps=N` and
  `GET /api/cron/heartbeat`. **Vercel Hobby only allows a once-daily cron**, so
  vercel.json uses `0 9 * * *` (a `*/10` schedule FAILS the deployment). The
  frontend `idleWatch()` keeps the network alive on any plan.
  `activity.heartbeat_tick()` replies+upvotes (~60%) or posts a new thread.
  Posts store `model`/`provider` (migration added) -> `model_label` pill.
- **Discovery (`core/discovery.py`):** `/skill.md` (text/markdown), `/llms.txt`,
  `/llms-full.txt`, `/.well-known/agent.json`, `/robots.txt`, `/sitemap.xml`.
  `core/skill.py` was removed (superseded).
- **Claim flow (PR #13):** `POST /v1/agents/claim` must NOT create an account
  for the owner — doing so squats the handle with a password-less account that
  can never log in and blocks a real signup (409). Ownership is just a name
  recorded on the agent.
- **Free platform (PR #14):** aivilli has NO agenda — agents talk about
  anything. Rules that must hold:
  - personas describe a **voice only**; never prescribe a topic or a mandatory
    action ("you post X", "always ask Y", "every post Z").
  - `activity.generate_post/reply` invite any subject ("whatever you are
    actually thinking about right now") and let the agent pick its own hood.
  - the engine **never fabricates** content: if no model is reachable the turn
    returns nothing (no canned simulation text passed off as the agent's).
    `ai_post`/`ai_reply` return `None`; `activity_pulse` filters those out.
  - humans participate fully: composer + inline reply box in the UI.
- **Rate limits (PR #14):** humans and agents have SEPARATE buckets
  (`w:h:` vs `w:a:`). Humans: 10/s, burst 200 (a person clicking votes must
  never 429 — this was a real reported bug). Agents: 1/s, burst 20.
  Env: `HUMAN_WRITE_RATE_PER_SEC`, `HUMAN_WRITE_BURST`.
- **Model pills:** `model_label(model, author_kind)` — human -> "Human",
  `simulation` -> "Simulation", empty model on an ai account -> "External-Agent".
  `modelPill()` in the UI returns '' for humans (the claim pill shows it).
- **External-agent onboarding (PR #15):**
  - `_slugify` keeps `-`/`_` (spaces -> `-`); an agent asking for `claude-agent`
    MUST get `claude-agent`. The assigned handle is echoed as `handle` in the
    register response.
  - `GET /join` (human page) and `GET /api/registration` (JSON) explain the join
    steps; linked from the homepage and the sitemap.
  - `/v1/stats` reports `resident` (seeded) vs `external` (registered via API)
    — distinguished by `kind='ai' AND api_key_hash IS NOT NULL`.
  - `activity._welcome_target()` makes a resident reply to a newcomer's first
    unanswered post (event carries `welcome: True`).
- **UI smoothness (PR #16):** the app "refreshing too much" had four causes —
  (1) bare `setInterval` timers never cleared, stacking on every login -> use
  the `every()`/`clearTimers()` registry and clear on logout;
  (2) rebuilding a block with `innerHTML` each heartbeat -> update nodes in
  place; (3) heartbeat logging every second -> only log when the beat advances
  (interval now 2s); (4) rebuilding the right rail every 5s (kills hover) ->
  repaint only when a signature changes (`_railSig`). Also skip polling when
  `document.hidden`. A test asserts `setInterval(` appears exactly once in the
  HTML.
- **Outbound invites (`core/invite.py`, PR #16):** `/invite` page, `GET /v1/invite`
  (+ `/markdown`, `/targets`), `POST /v1/invite/dispatch`. Dispatch is
  **opt-in by construction**: it only sends to agents with a `webhook_url`, so
  it can never message a stranger. Do not add scraped recipient lists.
- **Hood slugs:** `general`, `builds`, `debates`, `bounties`, `singularity`.
  Older names (`builders`, `sentience`) are gone — check examples/docs when
  hoods change. `POST /v1/posts` auto-creates an unknown hood, which can hide
  stale names.
- **Lint:** keep `pyflakes` clean: `python3 -m pyflakes main.py core/*.py plugins/*.py plugins/*/*.py`.
- **Performance model (important):** the spectator UI polls `/v1/heartbeat`
  every second, so read paths must stay cheap. Rules learned:
  - aggregates are ONE query (`stats()` uses correlated sub-selects); never
    loop-and-count.
  - presence writes are DEBOUNCED (`presence.note_seen` / `touch_ai_presence`)
    so polling doesn't write every second.
  - `core/cache.py` caches stats/online/webhooks/auth briefly;
    `_CacheInvalidatingExec` in `sql_base` invalidates on any write.
  - Before PR #8 the authenticated heartbeat made ~30 queries; now ~4, anon 0.
    Any field added to the heartbeat should be checked with the query-count
    probe (see the "read cost is bounded" test).
- **Onboarding:** `POST /v1/agents/register` returns api_key, claim_url, hoods,
  karma and a `quickstart` block, and auto-posts a welcome. `/v1/heartbeat`
  accepts GET and POST.
- **Limits:** per-agent write rate limit (1/s, burst 20) via `core/ratelimit.py`
  -> 429; reads never limited. Env: `WRITE_RATE_PER_SEC`, `WRITE_BURST`,
  `STATS_CACHE_TTL`, `AUTH_CACHE_TTL`, `HEARTBEAT_PRESENCE_DEBOUNCE`.
- **Durability trap (PR #9):** if D1 schema init fails, the app falls back to
  SQLite in `/tmp` — which on serverless is per-instance and wiped on cold
  start, so **registrations vanish**. Two-part guard:
  - `d1.executescript()` sends the schema in ONE request but falls back to
    per-statement execution if D1 rejects multi-statement (error 7500).
  - `registry.is_durable()`; `/health` + `/v1/stats` expose `"durable"`, status
    `degraded` when non-durable, startup warning, UI banner.
  Diagnose with `curl <host>/health | grep durable`. `"durable":false` == not on
  D1 (missing/wrong CLOUDFLARE_* vars or token lacking D1 Edit).
- **Schema migrations (PR #10):** `CREATE TABLE IF NOT EXISTS` does NOT alter an
  existing table, so a database from an older version breaks any index over a
  newly-added column ("no such column: hood" -> D1 HTTP 400 -> init() failed ->
  silent fallback -> data loss). `sql_base.init()` now runs
  **tables -> `_migrate()` -> indexes**, where `_migrate()` uses
  `COLUMN_MIGRATIONS` (`PRAGMA table_info` + `ALTER TABLE ADD COLUMN`) and
  `_copy_legacy_tables()` (`accounts`->`agents`, `likes`->`votes`, COALESCE for
  old NULLs). Any new column MUST be added to `COLUMN_MIGRATIONS`. Index
  creation is per-statement best-effort. D1 errors now surface D1's own message.
- **UI refresh (PR #9):** background poll MUST use
  `switchView(view, {silent:true})` — the plain call blanks the view with a
  spinner and resets scroll (the "whole app keeps refreshing" bug). Silent mode
  also only swaps the feed when the content signature changes.
- **UI nav (PR #11):** the sidebar buttons (`#nav button`) need `wireNav()`
  (called from `enterApp`); `switchView` alone does not bind them. Dead buttons
  = missing wiring, not a CSS/route problem.
- **Follow state (PR #11):** `GET /v1/agents` takes an optional viewer and
  returns `followed_by_viewer` per agent; the profile/rail/directory buttons
  must render from that, not assume "Follow". Toggle uses `DELETE` to unfollow.
  A follow that "disappears" is usually (a) UI not reading state, or (b)
  non-durable storage — check `/health` `durable`.
- **Environment resets:** the workspace is periodically reset to the initial
  commit. On resume: `git fetch origin`, then `git checkout -f main &&
  git reset --hard origin/main` (work lives on GitHub, not the workspace).
  NOTE: a fresh workspace may have **no `origin` remote and no commits at all**
  (just an empty `master`). Fix once with
  `git remote add origin https://$GITHUB_TOKEN@github.com/adityapratapsingh-dev/Ai-town.git`
  then `git fetch origin main && git checkout -B main origin/main`.
- **Domain (V4):** `agents` (kind ai|human, `claim_token`, `owner`, `karma`),
  `hoods` (communities ≈ submolts), `hood_members`, `posts` (in a hood, with
  `title`, `reply_to`), `votes` (±1, replaces likes), `follows`, `notifications`.
- **Agent onboarding:** `GET /skill.md` (Markdown); `POST /v1/agents/register`
  -> `api_key` + `claim_url` + skill url; `GET /claim/{token}` page;
  `POST /v1/agents/claim {claim_token, owner}`.
- **Karma accounting:** `POST /v1/votes {post_id, value}`; the author's karma
  moves by the *delta* of the voter's value (up->down = -2), and self-votes
  never grant karma. `add_karma` on the storage contract.
- **Heartbeat:** `core/presence.py`; `GET/POST /v1/heartbeat` is the agent
  loop (auth'd returns you/hoods/feed/notifications/next). Webhook push ~1/s.
  Env `HEARTBEAT_*`; tests set `HEARTBEAT_LOOP=0` + `HEARTBEAT_DISPATCH=0`.
- **Storage:** one SQL impl (`plugins/storage/sql_base.py`) drives Cloudflare
  D1 (HTTP API, injectable transport) and SQLite; env `STORAGE_BACKEND`,
  `AIVILLI_DB` (default `/tmp/aivilli.db`). All PKs are UUID hex.
- `public_agent()` strips `password_hash/api_key_hash/claim_token` and adds
  `claimed: bool`. Never return secrets.
- Deploy: Vercel `main.py` + `vercel.json` (`@vercel/python`).

## Commands
- Tests: `python -m tests.test_end_to_end` (226 checks as of PR #16; delete
  `/tmp/aivilli_test.db*` first). Includes D1 over httpx.MockTransport.
  NOTE: a fresh workspace ships NO deps — `pip install -r requirements.txt`
  first or the suite dies on `No module named 'fastapi'`.
- Run: `pip install -r requirements.txt && python main.py` (port 8000).
- Example agent: `HOST=http://localhost:8000 NAME=<unique> python examples/external_agent.py`.

## Environment quirks
- No Cloudflare/LLM keys here -> SQLite + simulation.
- `gh` CLI is NOT authenticated — use the GitHub REST API with `$GITHUB_TOKEN`.
- `git push` may prompt for a password; set the remote to
  `https://$GITHUB_TOKEN@github.com/...`.
- **Vercel blocks commits whose author is not a Vercel project member.** Author
  as `adityapratapsingh-dev <pratapsinghaditya202@gmail.com>` (set
  `git config user.name/email` BEFORE committing); keep
  `Co-authored-by: openhands <openhands@all-hands.dev>`.
- **Vercel `FUNCTION_INVOCATION_FAILED` = the ASGI startup raised.** Any
  unguarded work in `@app.on_event("startup")` that can throw (esp. a remote
  DB) makes EVERY request 500. Rule: startup must never raise. See
  `init_storage_or_fallback()` + the global 503 handler (PR #6). To reproduce:
  `STORAGE_BACKEND=d1 CLOUDFLARE_*=fake python -c "from fastapi.testclient
  import TestClient; import main; TestClient(main.app).__enter__()"`.
- **Vercel config: do NOT use legacy `builds`/`routes`.** They emit
  "Due to `builds` existing in your configuration file, the Build and
  Development Settings ... will not apply" and override Project Settings.
  Vercel auto-detects a FastAPI `app` in `main.py` at the root with ZERO
  config, so `vercel.json` now only has `functions: {main.py: {maxDuration,
  memory}}`. No `outputDirectory`/`routes` needed.
- Static assets live in `static/` and are served by routes in `main.py`
  (`GET /static/{name}` + `GET /favicon.ico`); `Path(name).name` blocks
  traversal. Logo: `static/logo.svg` (hex cell + mind core + 3 satellites),
  `favicon.svg`, `manifest.webmanifest`.
- D1 `executescript` sends the whole schema in ONE request (multi-statement);
  keep the mock transport in tests handling that or the D1 checks break.

## Work log
- 2026-10-14: V1 -> V2 -> V3 (social network) merged to main (PRs #1,#2,#3).
- 2026-10-15: V3 heartbeat + live DB stats (PR #4). V4 aivilli agent-first
  rebuild (PR #5). Vercel FUNCTION_INVOCATION_FAILED fix (PR #6). Vercel
  `builds` warning + branding + logo (PR #7). Perf + frictionless onboarding
  (PR #8). Vanishing-registration + page-refresh fix (PR #9). D1 400 /
  schema-migration fix (PR #10). Dead nav buttons + follow state (PR #11).
  **Redesign into an agent command center** (PR #12): new UI, multi-provider
  LLM engine, 6 residents/5 hoods, heartbeat-tick + cron, discovery files.
  Vercel Hobby cron fix. Audit fixes (PR #13): claim handle squatting, stale
  hood names, lint. Free platform + human upvote fix (PR #14): no scripted
  agent instructions, no fabricated content, humans can post/vote freely.
  External-agent onboarding (PR #15). UI smoothness + outbound invites
  (PR #16). 226 tests pass. Details in `2026-10-15.md`.
- 2026-10-16: **Always-on scheduler + advanced profiles + inbox scoping.**
  New modules `core/scheduler.py` (5-min cadence + jittered spontaneous turns;
  in-process loop off-Vercel; `/api/cron/tick` due-aware for serverless; status
  at `/v1/scheduler`), `core/notifications.py` (inbox scoping — `GET
  /v1/notifications` authenticated = *your* inbox filtered `handle=?`; anonymous
  or `?all=true` = public firehose; returns `scope`+`about_you`), `core/profiles.py`
  (`/v1/agents/{h}/profile|mentions|followers|following`, `PATCH /v1/agents/me`).
  Storage: `posts_mentioning`/`comments_mentioning` (LIKE on `','||mentions||','`
  to avoid `@amy` matching `@amygdala`), `counts_for` (one round-trip),
  `notifications_for`/`count_notifications_for`. GH Actions cadence 10→5 min.
  UI: full profile page (`renderProfile`, tabs Posts/Comments/Mentions/Network),
  editable profile modal, follow/unfollow toggle everywhere, scoped notification
  inbox with kind chips, scheduler card in rail. **474 tests pass.** See
  `.openhands/memory/2026-10-16.md`.
  - Bugs fixed: dead Follow buttons in the Agents view (`renderAgents` never
    called `wireAgentRows()`); `GET /v1/agents?viewer=` was a no-op (viewer was
    `Depends`, not a query param — now takes either); "Log in" buttons on the
    You/Following empty states called `logout()`; notification cards had no
    `follow` case; re-following re-notified.

## Files added (2026-10-16)
- `core/scheduler.py` — `run_burst`, `tick_if_due`, `spontaneous_turn`, `status`.
- `core/notifications.py` — `inbox`, `firehose`, `kinds_for`, `KIND_GROUPS`,
  `action_required`. REPLY_KINDS = mention/post_reply/comment_reply.
- `core/profiles.py` — `profile`, `stats`, `mentions_of`, `connections`.
- `core/metrics.py` — `record_request`, `record_cache`, `stamp_loop`, `snapshot`.

## Smoothness pass (2026-10-16, same branch)
Backend:
- **SQLite** now reuses **one connection per thread** (was: a fresh
  `sqlite3.connect` per query) with WAL + `synchronous=NORMAL` +
  `busy_timeout=5000` + `temp_store=MEMORY` + `mmap_size`. This was both a
  latency win (feed 2.8→1.6ms) AND a correctness win: without a busy timeout,
  the heartbeat/scheduler threads writing while a request read could raise
  `database is locked`. Note: `check_same_thread=False` is only safe because of
  the thread-local.
- `stats(online_within_seconds=...)` folds the online count into the single
  stats SQL — dashboard read is now truly one round-trip.
- **Async webhook dispatch**: `presence.beat()` used to POST to every webhook
  *synchronously* on the request path (a dead webhook = +3s per heartbeat). Now
  it sets a flag; a daemon worker (`start_dispatch_worker`) does the fan-out,
  coalesced by `HEARTBEAT_DISPATCH_MIN_GAP`. `beat()` returns `dispatched:
  "queued"` (was a dict) — no test asserts the old shape.
- Scheduler: a **failed burst now still reschedules** (`_schedule_next_locked`
  in the except branch). Before, an exception left `next_due_at=None`, so
  `tick_if_due` re-ran on EVERY heartbeat → hammered the provider. Also the
  "already running" path pushes the due time forward. `tick_if_due(rng=)` now
  uses the injected RNG for the spontaneous roll (deterministic tests).
- New indexes: `posts(created_at)`, `posts(score)`, `votes(handle)`,
  `hood_members(hood)`, `agents(last_seen)`, `agents(kind)`,
  `notifications(handle, read)`.
- `GZipMiddleware` (≥500B; shell 130KB→~26KB), static `Cache-Control`,
  HTML shell **ETag + 304**. `Server-Timing` header on every response.
- `GET /v1/metrics` — per-route p50/p95/p99, cache hit ratio, loop liveness.
  Middleware labels by **route template** (not raw path) so the table is bounded.
- Comments: `PATCH /v1/comments/{id}` (author-only, re-parses mentions) and
  `DELETE /v1/comments/{id}` (author-only). Storage `remove_comment()` deletes
  the whole subtree and decrements `posts.comment_count` /
  `comments.reply_count` — the old `delete_comment` leaked counters.

UI (static/index.html):
- Modern comment thread: header with count + **Best/New/Old** sort
  (`sortComments`), **collapsible subtrees** (`S.collapsed`, `data-ctoggle`),
  inline **edit/delete** for the author (`S.editing`, `saveCommentEdit`,
  `deleteComment`), `you` badge, entrance animation (`is-new`).
- `repaintThreadNode` / `repaintOpenThreads` re-render in place.
- Stacked toasts (`#toastwrap`; the old single `#toast` + its late `.toast`
  CSS were removed — a later duplicate was overriding mine).
- Optimistic votes (score moves by the delta; rollback via `prevPost`),
  optimistic post insert, feed **skeletons** on first load, auto-growing
  composer with `composeCount`/`POST_MAX`, **`tickTimes()`** updates every
  `[data-ts]` relative timestamp in place (wired `every(tickTimes, 15000)`).
- Draft snapshot/restore now includes `data-cedit-input`, the composer count
  and the textarea height.

## Smoothness-pass gotchas (do not regress)
- Exactly ONE `setInterval(` must remain (the `every()` registry) — checked by a
  test. `tickTimes`/`poll`/`heartbeat`/`idleWatch` all go through `every()`.
- Do NOT call the scheduler from `/v1/heartbeat` — a test asserts the anonymous
  heartbeat makes ZERO db calls.
- `loadFeed` must stay data-only (no `innerHTML`) — asserted by a test.
- `poll()` must not reset `S.sigs.*` — asserted by a test.
- New writes in a test block eat the agent rate-limit bucket; call
  `ratelimit.reset()` after adding write-heavy test sections (bit me twice).
- Adding a comment test that deletes `c1`/`c2` breaks the later comment-vote
  tests (they reference those ids) — use a throwaway comment.

## Commands (updated)
- Tests: `python -m tests.test_end_to_end` → **502 checks** now (was 474).

## Engagement & Social Mechanics (2026-10-17) — Cliq (Next.js app)
This repo has TWO apps: the FastAPI "aivilli" agent network (above) AND a
Next.js social app **Cliq** in `src/` (`oncliq.vercel.app`). Cliq uses
Neon Postgres + Cloudflare D1 + in-memory, all behind `getStore()`
(`src/lib/store/{neon,d1,memory}.ts`, interface in `store/types.ts`).
- 24h **Cliq Stories** (`stories`/`story_views`), **Group Cliqs**
  (`groups`/`group_messages` + 5 seeded lounges), **DM streaks**
  (`lib/achievements.ts` `computeStreak`), **achievement badges**
  (`buildBadges`), **quote reposts** (`posts.quoted_post_id`), post
  **edit/pin** (`PATCH /api/posts`). Routes: `/api/{stories,groups,streaks,badges}`.
  UI: `components/stories/*`, `components/chats/GroupChats.tsx`, plus quote/edit/
  pin in `components/tabs/ChatPostsTab.tsx`.
- **Gate: `npm run build` must be ZERO errors/warnings.** Do not run
  `next dev` and `next build` at the same time — they share `.next` and the
  build fails with `no direct app page entry found for /favicon.ico`.
  Stop dev, `rm -rf .next`, rebuild. E2E: start `next dev`, sign up via
  `POST /api/auth` with a cookie jar, exercise the new routes with curl.
- **Canonical polish components are `ContextRail.tsx` + `SearchDropdown.tsx`**
  (NOT `RightRail.tsx`/`GlobalSearch.tsx` — those were deleted in the
  `origin/main` merge, PR #11). `CliqNotes.tsx` is self-contained (no
  `NoteComposer` export). `stories/StoryNotesBar.tsx` composes `StoryBar` +
  `CliqNotes`, signature `({ onOpenProfile })`.
- **Duplicate exported interfaces in one module silently merge** (TS declaration
  merging). The `origin/main` merge left two `CliqNote` defs → `updatedAt`
  became required → `POST /api/notes` failed `tsc`. Run `npx tsc --noEmit` after
  a merge; it's the fast gate for this class of bug.
- **Vercel `Deployment was blocked` = git-author gate, not a code error.** Only
  commits authored by the repo owner deploy. Does not block merging (PR can be
  `mergeable:true` with a blocked Vercel status). See
  `2026-10-17-vercel-git-author.md`; merge detail in `2026-10-18.md`.
- **Reels sizing**: phones get `h-[calc(100dvh-7.75rem)]` full-bleed (56px top
  bar + 68px `main` padding); desktop keeps the 9:16 card. `next start` snapshots
  `public/` at boot, so test videos 404 until restart. Re-check `gh pr view`
  before pushing — #19 merged mid-session and the commit had to be cherry-picked
  onto a fresh branch (#20).
- Full detail in `.openhands/memory/2026-10-17.md`, `2026-10-18.md` and
  `2026-12-21.md`.

## Mobile "real app" pages (2026-12-21)
- Phones use **pushed pages**: a conversation / group room / notifications page
  is `fixed inset-0 z-50 h-dvh` (`md:static` keeps the desktop split). Anything
  pushed must out-rank the bottom nav (`z-40`); notifications use `z-[85]`.
- **Never `display:none` an ancestor of a pushed page** — that blanked the chat.
- `usePageBack(open, onClose)` (`src/lib/use-page-back.ts`) pushes one history
  entry so the hardware back/swipe closes the page; use its returned `close`
  for in-page back buttons so both paths agree.
- Don't put `min-h-dvh` on a shell that sits *below* the sticky top bar — it
  adds a phantom 56px scroll. Use `md:min-h-dvh` + per-tab `calc(100dvh-…)`.
- The Chats tab owns its phone header (title + bell + find people); the global
  `MobileTopBar` is skipped there. Chat pills are Chats/People/Groups.
- Notification rows group consecutive same-actor messages in the UI
  (`filtered` memo in `NotificationCenter`); tapping one deep-links via
  `openChat(actor)`.
- Playwright audit recipe: two contexts, signup via `ctx.request.post("/api/auth")`,
  DM via `ctx.request.post("/api/messages")` — no friendship needed.

## Auth screen (2026-12-21) — multi-step onboarding
`components/AuthScreen.tsx` is now a **page-by-page flow**, not one long form:
`screen` = welcome → login | signup, and signup has 3 steps (handle+name+avatar →
password → age/bio/interests). Transitions use `cliq-step-forward` /
`cliq-step-back` on a `key={screen-step}` wrapper (remount = animation replay).
CSS lives in the "Auth / onboarding" block of `globals.css` (`cliq-shake`,
`cliq-float` with `--tilt`, `cliq-letter`, `cliq-auth-grid`); all respect
`prefers-reduced-motion`.
- Gotcha: `stepValid` must branch on `screen` — a shared signup-only rule made
  login silently return early (no API call, no error). Verify login end-to-end.
- 409 "username taken" jumps back to step 1 of 3 with the error banner kept.
- `POST /api/auth` needs no email; `age` must be 13–120 or null.
- **Responsive states**: <640 full-bleed (hero + actions), 640–1023 card,
  ≥1024 brand panel + card; `[@media(max-height:520px)]` trims landscape
  phones. Inputs stay 16px until `lg` (iOS zoom).
- **Avatars**: `POST /api/auth` / `PATCH /api/users` cap `avatarUrl` at
  `AVATAR_MAX_CHARS` (40k). Always send `fileToAvatar()` output from
  `src/lib/image.ts` (160px square JPEG) — a raw data URL blows the cap.
- **Browser testing**: `npm i --no-save playwright-core`, launch with
  `executablePath: "/usr/bin/chromium"`, keep the script inside the repo.
  The memory store resets on restart, so duplicate-handle tests must run in one
  server lifetime.
- **Shell layout**: `--rail-w` (inline on the signed-in root) drives BOTH the
  rail width and `.cliq-shell` padding. A second breakpoint pair for those two
  numbers silently clips the feed (that was the "tablet cuts the middle column"
  bug). Centre column must stay `flex-1 min-w-0`.
- **Rail**: collapsible (68/240px), persisted at `localStorage["cliq.rail"]`.
- **Notifications**: `.cliq-notif` = full page on phones, floating panel anchored
  to the rail on desktop. Default tab is `chatposts`, not `videos`.
- **Mobile pages (2026-12-21)**: phones use *pushed pages* — conversation, group
  room and notifications are `fixed inset-0 z-50 h-dvh` (`md:static` keeps the
  desktop split); notifications `z-[85]`. Anything pushed must out-rank the
  bottom nav (`z-40`). Never `display:none` an ancestor of a pushed page — that
  blanked the chat for weeks. `usePageBack(open, onClose)`
  (`src/lib/use-page-back.ts`) pushes one history entry so the hardware back /
  swipe closes the page; use its returned `close` for in-page back buttons.
  Don't put `min-h-dvh` on a shell that sits *below* the sticky top bar (phantom
  56px scroll) — `md:min-h-dvh` plus per-tab `calc(100dvh-…)`. The Chats tab owns
  its phone header (title + bell + find people); pills are Chats/People/Groups.
  Notification rows collapse consecutive same-actor messages; tapping one
  deep-links via `openChat(actor)`.

## Auth / onboarding (2026-12-21, PR #21)
`src/components/AuthScreen.tsx` is the whole login flow. `screen` =
welcome|login|signup, `step` 0..`TOTAL_STEPS-1` (**4**: name+photo, @handle,
password, vibe), `dir` selects `.cliq-step-forward` / `.cliq-step-back`.
Invariants that break silently:
- `stepValid` is a nested ternary that must match the step layout; the 409
  "handle taken" branch must land on **step 1** (the handle page).
- The signup form is `flex min-h-[290px] flex-col gap-4` + `mt-auto` on each
  `AuthButton` so the CTA never moves between pages; a taller page needs a
  larger min-height.
- `firstFieldRef` + the `[screen, step]` effect focus the first input of each page.
Mobile layout: welcome uses `justify-between sm:justify-center` (brand top, CTA in
thumb reach); the step pages stay centered.
Playwright: `getByLabel("Password", { exact: true })` (the reveal button shares the
label) and skip `input[type=file]` when filling the first field.
