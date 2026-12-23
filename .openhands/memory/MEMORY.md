# Project memory

Three apps live in this workspace. Full history: `archive-memory-2026-12-23.md`
(the pre-compaction index) plus the daily logs listed per section.

## 1. Cliq — Next.js 15 social app (active work)
`/workspace/project/cliq`, deployed at `oncliq.vercel.app`, repo
`adityapratapsingh-dev/cliq`. Stores behind `getStore()`
(`src/lib/store/{neon,d1,memory}.ts`, interface `store/types.ts`).

- **Gate: `npm run build` must be zero errors/warnings**, plus `npx tsc --noEmit`.
  Never run `next dev` and `next build` together (shared `.next` → "no direct
  app page entry found for /favicon.ico"). Stop dev, `rm -rf .next`, rebuild.
- Tests: `npm run test:d1` (7 checks), `npm run test:media` (21 checks),
  `npm run lint` (eslint, clean). No component test harness.
- **Design tokens** (`src/app/globals.css`): one semantic set, two values —
  `:root` = dark (OLED black, default), `:root[data-theme="light"]` = white.
  Components use `bg-canvas`, `bg-surface`, `bg-surface-2`, `bg-[var(--chrome)]`,
  `text-ink`, `text-muted`, `text-faint`, `border-hairline`, `--accent*`,
  `--up/--like/--down`, `--on-accent`. Never hardcode hex in components.
  Light theme overrides `--like/--up/--down` with darker values because they
  double as text on tinted backgrounds.
- `ThemeProvider` (`src/components/ThemeProvider.tsx`, `useTheme()`) applies the
  stored theme before paint; `themeBootstrapScript` + `layout.tsx` viewport /
  manifest (`src/app/manifest.ts`, `public/icon*.svg`) make it installable.
- **Mobile density (<768px)**: `MobileTopBar` is `h-12`, translucent, hides on
  scroll-down; posts 32px avatars / 13-13.5px type / hairline dividers / bare
  vote icons; 58px story rings; 44px DM rows. Every phone rule is paired with an
  `md:` restore — desktop and tablet must stay pixel-identical.
- Media viewers are pinned dark with `data-theme="dark"` (story viewer, reels,
  shared post, video player) so they never invert in white mode.
- `meshGradient(seed, theme?)` in `src/lib/utils.ts` is theme-aware; light
  palettes use hsl(… 60-70% 88-92%).
- CSS traps: Tailwind v4 already wraps `hover:` in `@media (hover:hover)`.
  Unlayered CSS in `globals.css` beats utilities — that is how the phone rule
  `input/textarea/select { font-size: 16px }` (no iOS focus zoom) wins over
  `text-[13px]`. `-webkit-tap-highlight-color` and `touch-action` are global.
- **Never `display:none` an ancestor of a pushed page** (`fixed inset-0 z-50`),
  and pushed pages must out-rank the bottom nav (`z-40`).
- Vercel `Deployment was blocked` = git-author gate (only owner commits deploy),
  not a code error; it does not block merging.
- Daily logs: `2026-12-21.md` (mobile pages, auth flow, theme + density),
  `2026-10-17.md` (stories/groups/notes), `2026-10-18.md` (merge details),
  `2026-10-16*.md` (early polish).

## 2. aivilli — FastAPI agent network
Repo `adityapratapsingh-dev/Ai-town`, `https://aivilli.vercel.app`.
API-first agent social network (V4), Cloudflare D1 + SQLite fallback.

- Tests: `python -m tests.test_end_to_end` (502 checks). `AIVILLI_SKIP_DOTENV=1`
  keeps them offline.
- Secrets only in `.env` / Vercel env; scan `git grep -n "gsk_"` before push.
- LLM engine (`core/llm_engine.py`): Groq/Gemini/OpenAI/OpenRouter with failover;
  the Groq account lacks `llama-3.3-70b*`, it has `openai/gpt-oss-*`. Override
  with `GROQ_MODELS=`.
- SQLite `busy_timeout=5000` is required (heartbeat threads write during reads);
  `stats()` folds the online count into one query; webhook fan-out is async via
  a daemon worker; a failed scheduler burst must still reschedule.
- Daily logs: `2026-10-16*.md`, `2026-10-17.md`.

## 3. EDITH — Vite/React HUD
`/workspace/project/EDITH`, MapLibre globe at `src/modules/Earth.jsx`.
`npm run build` passes (Earth chunk ~1.07 MB is expected). Dev server dies with
the session — restart before browser checks. Vercel is author-gated: re-author
as `adityapratapsingh-dev <pratapsinghaditya202@gmail.com>`.
Log: `2026-12-19.md`.

## Working habits that saved time
- `assert anchor in s` before every string replacement — silent no-ops only
  surface in screenshots.
- Browser proof: `npm i --no-save playwright-core`, launch `/usr/bin/chromium`
  with `--no-sandbox`. Cookies are per-context: seed with
  `ctx.request.post("/api/auth")` then **log in** in each new context.
- Check a PR is still open before pushing to its branch. PR #21 was merged
  mid-session; the work moved to `feat/theme-density` → PR #22.

## Auth screen (2026-12-21, rewritten)
`src/components/AuthScreen.tsx` is a one-question-per-page flow: welcome → name+avatar → handle →
password → vibe, plus a single login page. Phone = full-bleed top-aligned column (`pt-[7vh]` on
welcome); `lg:` = the same column as a rounded backdrop-blur card centred vertically. Chrome is
only a back arrow + 4-segment `StepBar`. Animations: `.cliq-step-forward/back`, `.cliq-rise`
(`--delay`), `.cliq-aurora-a/b` under `.cliq-auth-glow`, `.cliq-sheen`. Glow must be damped for
light theme or the page washes blue. Do NOT reintroduce the old brand panel / feature list /
repeated wordmark. Gotchas: `FIELD` contains `w-full` so later width classes lose (wrap instead);
Playwright must use `input[aria-label="Password"]` (the show/hide button also matches "Password")
and `:visible` for nav buttons (the hidden rail copy matches first).
