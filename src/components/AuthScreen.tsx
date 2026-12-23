"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Camera,
  Check,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  Sparkles,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import { ApiClientError, api } from "@/lib/api-client";
import { INTEREST_OPTIONS } from "@/lib/constants";
import { fileToAvatar } from "@/lib/image";
import { Avatar } from "@/components/ui/Primitives";
import type { PublicUser, SessionUser } from "@/types/cliq";
import { cx } from "@/lib/utils";

type Screen = "welcome" | "login" | "signup";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const TOTAL_STEPS = 4;

/* 16px on phones: iOS zooms the page when a focused field is smaller. */
const FIELD =
  "w-full rounded-xl border border-hairline bg-white/[0.03] px-3.5 py-3 text-[16px] text-white outline-none transition placeholder:text-faint hover:border-white/15 focus:border-[var(--accent-2)] focus:bg-white/[0.05] focus:shadow-[0_0_0_3px_var(--accent-soft)] lg:text-[15px]";

const RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const STRENGTH_LABELS = ["Too short", "Weak", "Okay", "Good", "Strong"];
const STRENGTH_TONES = ["#ff3040", "#ff3040", "#f59e0b", "#10b981", "#10b981"];

export function AuthScreen({ onAuthed }: { onAuthed: (user: SessionUser) => void }) {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [attempted, setAttempted] = useState(false);

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [age, setAge] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [interests, setInterests] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const stepRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement | null>(null);
  const painted = useRef(false);

  const usernameOk = USERNAME_RE.test(username);
  const nameOk = displayName.trim().length > 0;
  const passwordOk = password.length >= 6;
  const ageValue = Number(age);
  const ageOk = age.trim() === "" || (Number.isFinite(ageValue) && ageValue >= 13 && ageValue <= 120);

  const stepValid =
    screen === "login"
      ? Boolean(username.trim() && password)
      : step === 0
        ? nameOk
        : step === 1
          ? usernameOk
          : step === 2
            ? passwordOk
            : ageOk;

  const strength = useMemo(() => {
    if (!password) return 0;
    let score = password.length >= 6 ? 1 : 0;
    if (password.length >= 10) score += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
    return Math.min(score, 4);
  }, [password]);

  const preview: Pick<PublicUser, "id" | "username" | "displayName" | "avatarUrl"> = {
    id: "preview",
    username: username || "you",
    displayName: displayName || "New Cliq user",
    avatarUrl: avatarUrl || null,
  };

  /* Focus the new page so screen readers announce it and phones scroll back to the top. */
  useEffect(() => {
    if (!painted.current) {
      painted.current = true;
      return;
    }
    stepRef.current?.focus({ preventScroll: true });
    if (screen === "signup" || screen === "login") {
      firstFieldRef.current?.focus({ preventScroll: true });
    }
  }, [screen, step]);

  function clearError() {
    setError((current) => (current ? null : current));
  }

  function goTo(next: Screen, nextStep = 0, direction: 1 | -1 = 1) {
    setDir(direction);
    setScreen(next);
    setStep(nextStep);
    setAttempted(false);
    setError(null);
  }

  function back() {
    if (screen === "signup" && step > 0) return goTo("signup", step - 1, -1);
    return goTo("welcome", 0, -1);
  }

  async function pickAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setAvatarBusy(true);
    try {
      setAvatarUrl(await fileToAvatar(file));
      clearError();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that image.");
      setShakeKey((key) => key + 1);
    } finally {
      setAvatarBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setAttempted(true);
    setError(null);
    if (!stepValid) return;

    if (screen === "signup" && step < TOTAL_STEPS - 1) {
      goTo("signup", step + 1, 1);
      return;
    }

    setBusy(true);
    try {
      const { user } =
        screen === "login"
          ? await api.logIn(username, password)
          : await api.signUp({
              username,
              displayName: displayName.trim(),
              password,
              age: age.trim() ? Number(age) : null,
              bio: bio.trim(),
              avatarUrl: avatarUrl.trim() || null,
              interests,
            });
      onAuthed(user);
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Can't reach Cliq right now. Check your connection and try again.";
      setError(message);
      setShakeKey((key) => key + 1);
      // A taken handle can only be fixed on the first step.
      if (err instanceof ApiClientError && err.status === 409 && screen === "signup") {
        setAttempted(false);
        setDir(-1);
        setStep(1);
      }
    } finally {
      setBusy(false);
    }
  }

  const errorBanner = error ? (
    <p
      key={shakeKey}
      role="alert"
      aria-live="polite"
      className="cliq-shake rounded-xl border border-[var(--like)]/35 bg-[var(--like)]/10 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[var(--like)]"
    >
      {error}
    </p>
  ) : null;

  return (
    <div className="relative flex min-h-dvh bg-canvas text-ink">
      <BrandPanel />

      <main className="relative flex w-full flex-1 flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[radial-gradient(90%_100%_at_50%_0%,var(--accent-soft),transparent_72%)] lg:hidden"
        />
        {screen === "welcome" ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden lg:hidden">
            <div className="absolute -left-24 top-16 h-64 w-64 rounded-full bg-[var(--accent)] opacity-20 blur-[100px]" />
            <div className="absolute -right-20 top-80 h-56 w-56 rounded-full bg-[var(--accent-3)] opacity-10 blur-[100px]" />
          </div>
        ) : null}

        <div className="relative mx-auto flex w-full max-w-[430px] flex-1 flex-col px-5 py-6 sm:px-6 sm:py-10 [@media(max-height:520px)]:py-3">
          <div
            className={cx(
              "flex flex-1 flex-col",
              screen === "welcome" ? "justify-between sm:justify-center" : "justify-center",
            )}
          >
            {screen === "welcome" ? <MobileHero /> : null}

            <div className="rounded-[26px] sm:border sm:border-white/[0.07] sm:bg-surface/90 sm:p-7 sm:shadow-[0_28px_70px_-40px_rgba(0,0,0,0.9)] sm:backdrop-blur-xl [@media(max-height:520px)]:p-5">
              {screen === "welcome" ? (
                <header className="hidden items-center justify-between gap-3 sm:flex">
                  <Wordmark className="text-xl" />
                </header>
              ) : (
                <header className="flex items-center justify-between gap-3">
                  <Wordmark className="text-xl" />
                  {screen === "signup" ? (
                    <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">
                      Step {step + 1} of {TOTAL_STEPS}
                    </span>
                  ) : null}
                </header>
              )}

              {screen === "signup" ? (
                <div
                  className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-white/10"
                  role="progressbar"
                  aria-label="Sign-up progress"
                  aria-valuemin={1}
                  aria-valuemax={TOTAL_STEPS}
                  aria-valuenow={step + 1}
                >
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500 ease-out"
                    style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
                  />
                </div>
              ) : null}

              <div ref={stepRef} tabIndex={-1} className="mt-6 outline-none">
                <div key={`${screen}-${step}`} className={dir === 1 ? "cliq-step-forward" : "cliq-step-back"}>
                  {screen === "welcome" ? (
                    <Welcome onCreate={() => goTo("signup", 0, 1)} onLogin={() => goTo("login", 0, 1)} />
                  ) : screen === "login" ? (
                    <form onSubmit={submit} noValidate className="space-y-4">
                      <BackButton onClick={back} />

                      <StepHeading title="Welcome back" body="Log in to pick up where you left off." />

                      <div className="space-y-2.5">
                        <IconField icon={<AtSign size={16} strokeWidth={1.75} />}>
                          <input
                            value={username}
                            onChange={(e) => {
                              setUsername(sanitizeUsername(e.target.value));
                              clearError();
                            }}
                            name="username"
                            aria-label="Username"
                            autoComplete="username"
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            enterKeyHint="next"
                            placeholder="Username"
                            className={cx(FIELD, "pl-10")}
                          />
                        </IconField>

                        <IconField icon={<Lock size={16} strokeWidth={1.75} />}>
                          <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              clearError();
                            }}
                            name="password"
                            aria-label="Password"
                            autoComplete="current-password"
                            enterKeyHint="go"
                            placeholder="Password"
                            className={cx(FIELD, "pl-10 pr-12")}
                          />
                          <RevealButton shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                        </IconField>
                      </div>

                      {errorBanner}

                      <AuthButton type="submit" loading={busy} disabled={!username.trim() || !password}>
                        Log in
                      </AuthButton>

                      <p className="pt-1 text-center text-xs text-muted">
                        New to Cliq?{" "}
                        <button
                          type="button"
                          onClick={() => goTo("signup", 0, 1)}
                          className={cx(
                            "rounded font-semibold text-[var(--accent-3)] transition hover:text-white",
                            RING,
                          )}
                        >
                          Create an account
                        </button>
                      </p>
                    </form>
                  ) : (
                    <form onSubmit={submit} noValidate className="flex min-h-[290px] flex-col gap-4">
                      <BackButton onClick={back} />

                      {step === 0 ? (
                        <>
                          <StepHeading title="What's your name?" body="This is what people see on your profile." />

                          <div className="flex flex-col items-center gap-2.5 pt-1">
                            <label className="relative inline-flex cursor-pointer">
                              <input
                                type="file"
                                accept="image/*"
                                aria-label="Upload profile photo"
                                className="peer sr-only"
                                onChange={pickAvatar}
                              />
                              <span className="relative block rounded-full ring-1 ring-hairline ring-offset-2 ring-offset-canvas transition peer-focus-visible:ring-2 peer-focus-visible:ring-white/60">
                                <Avatar user={preview} size={88} />
                                <span className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full border-2 border-canvas bg-surface-2 text-ink/90 transition-transform duration-150 active:scale-90">
                                  {avatarBusy ? (
                                    <Loader2 size={14} className="animate-spin" />
                                  ) : (
                                    <Camera size={14} strokeWidth={2} />
                                  )}
                                </span>
                              </span>
                            </label>
                            <span className="text-[11px] text-faint">
                              {avatarBusy ? "Reading photo…" : "Add a photo — optional"}
                            </span>
                          </div>

                          <div>
                            <input
                              ref={firstFieldRef}
                              value={displayName}
                              onChange={(e) => {
                                setDisplayName(e.target.value);
                                clearError();
                              }}
                              maxLength={60}
                              name="name"
                              aria-label="Full name"
                              autoComplete="name"
                              enterKeyHint="next"
                              placeholder="Full name"
                              className={FIELD}
                            />
                            <p className="mt-1.5 pl-1 text-[11px] text-faint">You can change this any time.</p>
                          </div>

                          {errorBanner}

                          <AuthButton type="submit" className="mt-auto" disabled={!nameOk}>
                            Continue <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                          </AuthButton>
                        </>
                      ) : step === 1 ? (
                        <>
                          <StepHeading title="Pick your @handle" body="This is how friends find you." />

                          <div>
                            <div className="relative">
                              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[16px] font-medium text-muted lg:text-[15px]">
                                @
                              </span>
                              <input
                                ref={firstFieldRef}
                                value={username}
                                onChange={(e) => {
                                  setUsername(sanitizeUsername(e.target.value));
                                  clearError();
                                }}
                                name="username"
                                aria-label="Username"
                                aria-invalid={attempted && !usernameOk}
                                autoComplete="username"
                                autoCapitalize="none"
                                autoCorrect="off"
                                spellCheck={false}
                                enterKeyHint="next"
                                placeholder="username"
                                className={cx(FIELD, "pl-9")}
                              />
                            </div>
                            <p
                              className={cx(
                                "mt-1.5 pl-1 text-[11px]",
                                attempted && !usernameOk ? "text-[var(--like)]" : usernameOk ? "text-ink/70" : "text-faint",
                              )}
                            >
                              {attempted && !usernameOk
                                ? "Use 3–20 characters: letters, numbers or underscores."
                                : usernameOk
                                  ? `cliq.app/@${username}`
                                  : "3–20 characters: letters, numbers or underscores."}
                            </p>
                          </div>

                          {errorBanner}

                          <AuthButton type="submit" className="mt-auto" disabled={!usernameOk}>
                            Continue <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                          </AuthButton>
                        </>
                      ) : step === 2 ? (
                        <>
                          <StepHeading title="Set a password" body="At least 6 characters. Longer is stronger." />

                          <IconField icon={<Lock size={16} strokeWidth={1.75} />}>
                            <input
                              ref={firstFieldRef}
                              type={showPassword ? "text" : "password"}
                              value={password}
                              onChange={(e) => {
                                setPassword(e.target.value);
                                clearError();
                              }}
                              name="password"
                              aria-label="Password"
                              autoComplete="new-password"
                              enterKeyHint="next"
                              placeholder="Create a password"
                              className={cx(FIELD, "pl-10 pr-12")}
                            />
                            <RevealButton shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                          </IconField>

                          <div className="space-y-1.5">
                            <div className="flex gap-1">
                              {Array.from({ length: 4 }).map((_, i) => (
                                <span
                                  key={i}
                                  className="h-[3px] flex-1 rounded-full transition-all duration-300"
                                  style={{
                                    background:
                                      password && i < strength ? STRENGTH_TONES[strength] : "rgba(255,255,255,0.1)",
                                  }}
                                />
                              ))}
                            </div>
                            <p className="text-[11px] text-faint">
                              {password ? STRENGTH_LABELS[strength] : "Mix letters, numbers and symbols."}
                            </p>
                          </div>

                          {errorBanner}

                          <AuthButton type="submit" className="mt-auto" disabled={!passwordOk}>
                            Continue <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                          </AuthButton>
                        </>
                      ) : (
                        <>
                          <StepHeading title="What's your vibe?" body="Optional — this tunes your feed." />

                          <div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                              <div className="w-[5.5rem] shrink-0">
                                <input
                                  ref={firstFieldRef}
                                  value={age}
                                  onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
                                  inputMode="numeric"
                                  name="age"
                                  placeholder="Age"
                                  aria-label="Age"
                                  aria-invalid={attempted && !ageOk}
                                  enterKeyHint="done"
                                  className={FIELD}
                                />
                              </div>
                              <p
                                className={cx(
                                  "text-[11px]",
                                  attempted && !ageOk ? "text-[var(--like)]" : "text-faint",
                                )}
                              >
                                {attempted && !ageOk ? "Age must be 13–120." : "Keeps the feed age-appropriate."}
                              </p>
                            </div>
                          </div>

                          <div>
                            <p className="mb-2 text-xs font-medium text-muted">Pick a few interests</p>
                            <div className="flex flex-wrap gap-2">
                              {INTEREST_OPTIONS.map((interest) => {
                                const active = interests.includes(interest);
                                return (
                                  <button
                                    key={interest}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                      setInterests((prev) =>
                                        active ? prev.filter((i) => i !== interest) : [...prev, interest],
                                      )
                                    }
                                    className={cx(
                                      "inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-95",
                                      RING,
                                      active
                                        ? "bg-ink text-canvas"
                                        : "bg-white/[0.04] text-muted hover:bg-white/[0.08] hover:text-ink/90",
                                    )}
                                  >
                                    {active ? <Check size={12} strokeWidth={3} /> : null}
                                    {interest}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <details className="group">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-medium text-faint transition-colors hover:text-muted">
                              <span className="grid h-4 w-4 place-items-center rounded-full border border-hairline text-[10px] leading-none">
                                +
                              </span>
                              Add a bio (optional)
                            </summary>
                            <div className="pt-2">
                              <textarea
                                value={bio}
                                onChange={(e) => setBio(e.target.value)}
                                rows={2}
                                maxLength={300}
                                name="bio"
                                placeholder="Write a short bio…"
                                aria-label="Bio"
                                className={cx(FIELD, "resize-none leading-relaxed")}
                              />
                              <p className="mt-1 text-right text-[11px] text-faint">{bio.length}/300</p>
                            </div>
                          </details>

                          {errorBanner}

                          <AuthButton type="submit" className="mt-auto" loading={busy} disabled={!ageOk}>
                            Create account
                          </AuthButton>
                        </>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="pb-safe">
            <p className="mt-6 px-2 text-center text-[11px] leading-relaxed text-faint">
              Passwords are hashed before they are stored. Cliq is built for ages 13–19 with safety controls on by
              default.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

function sanitizeUsername(value: string) {
  return value.replace(/^@+/, "").replace(/[^a-z0-9_]/gi, "").toLowerCase().slice(0, 20);
}

function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-baseline font-semibold tracking-tight text-white", className)}>
      {"Cliq".split("").map((letter, i) => (
        <span key={i} className="cliq-letter" style={{ animationDelay: `${i * 55}ms` }}>
          {letter}
        </span>
      ))}
      <span
        className="cliq-letter ml-1 inline-block h-[0.22em] w-[0.22em] rounded-full bg-[var(--accent-2)]"
        style={{ animationDelay: "240ms" }}
      />
    </span>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "-ml-2 inline-flex h-9 items-center gap-1.5 rounded-full pl-2 pr-3 text-xs font-medium text-muted transition hover:bg-white/[0.06] hover:text-white",
        RING,
      )}
    >
      <ArrowLeft size={14} /> Back
    </button>
  );
}

function StepHeading({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-tight text-white">{title}</h1>
      <p className="mt-1 text-sm text-muted">{body}</p>
    </div>
  );
}

function IconField({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{icon}</span>
      {children}
    </div>
  );
}

function RevealButton({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Hide password" : "Show password"}
      className={cx(
        "absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:bg-white/[0.06] hover:text-ink/90",
        RING,
      )}
    >
      {shown ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
    </button>
  );
}

function AuthButton({
  children,
  loading,
  className,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[var(--accent-2)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[var(--accent)] disabled:active:scale-100",
        RING,
        className,
      )}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
      {children}
    </button>
  );
}

function MobileHero() {
  return (
    <div className="mb-8 sm:hidden">
      <Wordmark className="text-2xl" />
      <h1 className="mt-7 text-[31px] font-semibold leading-[1.12] tracking-tight text-white">
        Find your Cliq.
        <br />
        <span className="text-muted">Share your vibe.</span>
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        A calmer place to post photos, videos and thoughts — and to find people who match your vibe.
      </p>

      <ul className="mt-7 space-y-3.5">
        <Feature
          icon={<Sparkles size={15} strokeWidth={1.75} />}
          title="Stories that vanish in 24h"
          body="Drop a moment, keep the feed fresh."
        />
        <Feature
          icon={<Users size={15} strokeWidth={1.75} />}
          title="Group Cliqs for your crew"
          body="Lounges for gaming, music and late nights."
        />
        <Feature
          icon={<Video size={15} strokeWidth={1.75} />}
          title="Posts, photos and reels"
          body="One feed for everything you make."
        />
      </ul>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="relative hidden shrink-0 overflow-hidden border-r border-white/[0.06] lg:flex lg:w-[46%] lg:max-w-[620px] lg:flex-col lg:justify-between lg:px-12 lg:py-12">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="cliq-auth-grid absolute inset-0" />
        <div className="absolute -left-24 top-1/4 h-[340px] w-[340px] rounded-full bg-[var(--accent)] opacity-20 blur-[110px]" />
        <div className="absolute -right-20 bottom-1/4 h-[280px] w-[280px] rounded-full bg-[var(--accent-3)] opacity-10 blur-[110px]" />
      </div>

      <div className="relative">
        <Wordmark className="text-3xl" />
        <h2 className="mt-10 text-[34px] font-semibold leading-[1.1] tracking-tight text-white">
          Find your Cliq.
          <br />
          <span className="text-muted">Share your vibe.</span>
        </h2>

        <ul className="mt-9 space-y-4">
          <Feature
            icon={<Sparkles size={15} strokeWidth={1.75} />}
            title="Stories that vanish in 24h"
            body="Drop a moment, keep the feed fresh."
          />
          <Feature
            icon={<Users size={15} strokeWidth={1.75} />}
            title="Group Cliqs for your crew"
            body="Lounges for gaming, music and late nights."
          />
          <Feature
            icon={<Video size={15} strokeWidth={1.75} />}
            title="Posts, photos and reels"
            body="One feed for everything you make."
          />
        </ul>
      </div>

      <PreviewCards />

      <p className="relative text-[11px] text-faint">Built for ages 13–19 · Safety on by default.</p>
    </aside>
  );
}

function Feature({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-hairline bg-white/[0.03] text-[var(--accent-3)]">
        {icon}
      </span>
      <span>
        <span className="block text-sm font-medium text-ink/90">{title}</span>
        <span className="block text-xs leading-relaxed text-muted">{body}</span>
      </span>
    </li>
  );
}

function PreviewCards() {
  return (
    <div aria-hidden className="relative mt-8 hidden h-[240px] w-full min-[1200px]:block">
      <div
        className="cliq-float absolute left-0 top-2 w-[250px] rounded-2xl border border-white/[0.08] bg-surface/95 p-4 shadow-[0_30px_60px_-30px_rgba(0,0,0,1)]"
        style={{ "--tilt": "-4deg", animationDelay: "0.2s" } as CSSProperties}
      >
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[var(--accent-3)] to-[var(--accent)]" />
          <div className="flex-1">
            <div className="h-2 w-24 rounded-full bg-white/25" />
            <div className="mt-1.5 h-1.5 w-14 rounded-full bg-white/10" />
          </div>
        </div>
        <div className="mt-3.5 space-y-2">
          <div className="h-2 w-full rounded-full bg-white/10" />
          <div className="h-2 w-[85%] rounded-full bg-white/10" />
          <div className="h-2 w-[60%] rounded-full bg-white/10" />
        </div>
        <div className="mt-4 flex gap-1.5">
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-muted">
            #Gaming
          </span>
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-muted">
            #LateNight
          </span>
        </div>
      </div>

      <div
        className="cliq-float absolute right-0 top-28 w-[200px] rounded-2xl border border-white/[0.08] bg-surface/95 p-3.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,1)]"
        style={{ "--tilt": "5deg", animationDelay: "1.4s" } as CSSProperties}
      >
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
          <Flame size={13} strokeWidth={2} className="text-[var(--accent-3)]" /> 7-day streak
        </div>
        <div className="mt-2.5 flex gap-1">
          {Array.from({ length: 7 }).map((_, i) => (
            <span
              key={i}
              className={cx("h-1.5 flex-1 rounded-full", i < 6 ? "bg-[var(--accent)]" : "bg-white/10")}
            />
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-muted">Keep the chat alive with your Cliq.</p>
      </div>
    </div>
  );
}

function Welcome({ onCreate, onLogin }: { onCreate: () => void; onLogin: () => void }) {
  return (
    <div>
      <div className="hidden sm:block">
        <h1 className="text-[26px] font-semibold tracking-tight text-white">Get started</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted [@media(max-height:520px)]:hidden">
          A calmer place to post photos, videos and thoughts — and to find people who match your vibe.
        </p>
      </div>

      <div className="sm:mt-7">
        <AuthButton type="button" onClick={onCreate}>
          <UserRound size={16} strokeWidth={2} /> Create account
        </AuthButton>
      </div>

      <p className="mt-4 text-center text-[13px] text-muted">
        Already have a Cliq?{" "}
        <button
          type="button"
          onClick={onLogin}
          className={cx("rounded font-semibold text-ink transition-colors hover:text-white", RING)}
        >
          Log in
        </button>
      </p>

      <p className="mt-6 text-center text-[11px] text-faint">Takes about 30 seconds. No email needed.</p>
    </div>
  );
}
