"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Eye,
  EyeOff,
  Loader2,
  UserRound,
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

/* 17px on phones: below 16px iOS zooms the whole page when a field is focused. */
const FIELD =
  "w-full rounded-xl bg-[var(--input)] px-4 py-3.5 text-[17px] text-ink outline-none transition-[background-color,box-shadow] duration-150 placeholder:text-faint focus:bg-[var(--surface-2)] focus:shadow-[0_0_0_2px_var(--accent)]";

const RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--canvas)]";

const STRENGTH_LABELS = ["Too short", "Weak", "Okay", "Good", "Strong"];
const STRENGTH_TONES = ["var(--like)", "var(--like)", "var(--down)", "var(--up)", "var(--up)"];

/**
 * Authentication, one question per page.
 *
 * The flow is a tiny state machine: `welcome` → `signup` (4 pages) or `login`
 * (one page). Each page is a single decision with a primary action pinned to the
 * bottom, the content slides between pages, and the only chrome is a back arrow
 * plus a four-segment progress bar — no card, no repeated wordmark, no feature
 * list competing with the form.
 */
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

  /* Focus the new page so screen readers announce it; phones scroll to the top. */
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
      // A taken handle can only be fixed on the handle page.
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
      className="cliq-shake rounded-xl bg-[var(--like)]/12 px-3.5 py-2.5 text-[13px] font-medium leading-relaxed text-[var(--like)]"
    >
      {error}
    </p>
  ) : null;

  const showBack = screen !== "welcome";

  return (
    <div className="relative flex min-h-dvh flex-col bg-canvas text-ink">
      <AuthBackdrop />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full justify-center">
        <div className="flex min-h-dvh w-full max-w-[430px] flex-col px-6 sm:px-7 lg:my-auto lg:min-h-0 lg:max-w-[460px] lg:rounded-[28px] lg:border lg:border-[var(--hairline-strong)] lg:bg-[var(--surface)]/85 lg:px-9 lg:py-8 lg:shadow-[0_40px_100px_-56px_rgba(0,0,0,0.95)] lg:backdrop-blur-xl">
        <header className="flex h-14 shrink-0 items-center justify-between">
          {showBack ? (
            <button
              type="button"
              onClick={back}
              aria-label="Back"
              className={cx(
                "-ml-2 grid h-10 w-10 place-items-center rounded-full text-ink transition active:scale-90",
                RING,
              )}
            >
              <ArrowLeft size={22} strokeWidth={2} />
            </button>
          ) : (
            <span />
          )}

          {screen === "signup" ? <StepBar active={step} total={TOTAL_STEPS} /> : null}
        </header>

        <div className="flex flex-1 flex-col pt-3 pb-2">
          <div ref={stepRef} tabIndex={-1} className="outline-none">
            <div key={`${screen}-${step}`} className={dir === 1 ? "cliq-step-forward" : "cliq-step-back"}>
              {screen === "welcome" ? (
                <Welcome onCreate={() => goTo("signup", 0, 1)} onLogin={() => goTo("login", 0, 1)} />
              ) : screen === "login" ? (
                <form onSubmit={submit} noValidate className="flex flex-col gap-5">
                  <div className="cliq-rise" style={{ "--delay": "0ms" } as React.CSSProperties}>
                    <h1 className="text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">Log in</h1>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-muted">
                      Pick up where you left off.
                    </p>
                  </div>

                  <div className="cliq-rise space-y-2.5" style={{ "--delay": "60ms" } as React.CSSProperties}>
                    <input
                      ref={firstFieldRef}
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
                      className={FIELD}
                    />
                    <RevealField shown={showPassword} onToggle={() => setShowPassword((v) => !v)}>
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
                        className={cx(FIELD, "pr-12")}
                      />
                    </RevealField>
                  </div>

                  {errorBanner}

                  <div className="cliq-rise" style={{ "--delay": "120ms" } as React.CSSProperties}>
                    <AuthButton type="submit" loading={busy} disabled={!username.trim() || !password}>
                      Log in
                    </AuthButton>
                    <p className="mt-5 text-center text-[13.5px] text-muted">
                      New to Cliq?{" "}
                      <button
                        type="button"
                        onClick={() => goTo("signup", 0, 1)}
                        className={cx("rounded font-semibold text-[var(--accent)]", RING)}
                      >
                        Create an account
                      </button>
                    </p>
                  </div>
                </form>
              ) : (
                <form onSubmit={submit} noValidate className="flex flex-col gap-5">
                  {step === 0 ? (
                    <>
                      <PageHeader
                        title="What's your name?"
                        body="This is the name people see on your profile."
                      />

                      <div
                        className="cliq-rise flex flex-col items-center gap-2 pt-1"
                        style={{ "--delay": "70ms" } as React.CSSProperties}
                      >
                        <label className="relative inline-flex cursor-pointer">
                          <input
                            type="file"
                            accept="image/*"
                            aria-label="Upload profile photo"
                            className="peer sr-only"
                            onChange={pickAvatar}
                          />
                          <span className="relative block rounded-full transition-transform duration-150 active:scale-95 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent)] peer-focus-visible:ring-offset-4 peer-focus-visible:ring-offset-[var(--canvas)]">
                            {avatarUrl ? (
                              <Avatar user={preview} size={96} />
                            ) : (
                              <span
                                style={{ width: 96, height: 96 }}
                                className="grid place-items-center rounded-full bg-[var(--input)] text-faint ring-1 ring-inset ring-[var(--hairline-strong)]"
                              >
                                <UserRound size={34} strokeWidth={1.5} />
                              </span>
                            )}
                            <span className="absolute -bottom-0.5 -right-0.5 grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--canvas)] bg-[var(--surface-2)] text-ink">
                              {avatarBusy ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Camera size={14} strokeWidth={2} />
                              )}
                            </span>
                          </span>
                        </label>
                        <span className="text-[11.5px] text-faint">
                          {avatarBusy ? "Reading photo…" : "Add a photo — optional"}
                        </span>
                      </div>

                      <div className="cliq-rise" style={{ "--delay": "130ms" } as React.CSSProperties}>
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
                      </div>

                      {errorBanner}

                      <AuthButton type="submit" disabled={!nameOk}>
                        Continue <ArrowRight size={17} />
                      </AuthButton>
                    </>
                  ) : step === 1 ? (
                    <>
                      <PageHeader title="Choose your username" body="Friends find you with this. Letters, numbers, underscore." />

                      <div className="cliq-rise" style={{ "--delay": "70ms" } as React.CSSProperties}>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[17px] font-medium text-muted">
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
                            "mt-2 pl-1 text-[12px]",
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

                      <AuthButton type="submit" disabled={!usernameOk}>
                        Continue <ArrowRight size={17} />
                      </AuthButton>
                    </>
                  ) : step === 2 ? (
                    <>
                      <PageHeader title="Create a password" body="At least 6 characters. Longer is stronger." />

                      <div className="cliq-rise" style={{ "--delay": "70ms" } as React.CSSProperties}>
                        <RevealField shown={showPassword} onToggle={() => setShowPassword((v) => !v)}>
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
                            placeholder="Password"
                            className={cx(FIELD, "pr-12")}
                          />
                        </RevealField>

                        <div className="mt-3 space-y-1.5 pl-1">
                          <div className="flex gap-1.5">
                            {Array.from({ length: 4 }).map((_, i) => (
                              <span
                                key={i}
                                className="h-[3px] flex-1 rounded-full transition-[background-color] duration-300"
                                style={{
                                  background:
                                    password && i < strength ? STRENGTH_TONES[strength] : "var(--hairline-strong)",
                                }}
                              />
                            ))}
                          </div>
                          <p className="text-[12px] text-faint">
                            {password ? STRENGTH_LABELS[strength] : "Mix letters, numbers and symbols."}
                          </p>
                        </div>
                      </div>

                      {errorBanner}

                      <AuthButton type="submit" disabled={!passwordOk}>
                        Continue <ArrowRight size={17} />
                      </AuthButton>
                    </>
                  ) : (
                    <>
                      <PageHeader title="Add your vibe" body="Optional — it tunes who you see first." />

                      <div className="cliq-rise space-y-4" style={{ "--delay": "70ms" } as React.CSSProperties}>
                        <div className="flex items-center gap-3">
                          <div className="w-[92px] shrink-0">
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
                              className={cx(FIELD, "text-center tabular-nums")}
                            />
                          </div>
                          <p className={cx("text-[12px]", attempted && !ageOk ? "text-[var(--like)]" : "text-faint")}>
                            {attempted && !ageOk ? "Age must be 13–120." : "Keeps the feed age-appropriate."}
                          </p>
                        </div>

                        <div>
                          <p className="mb-2.5 text-[13px] font-medium text-muted">Pick a few interests</p>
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
                                    "inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium transition active:scale-95",
                                    RING,
                                    active
                                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                                      : "bg-[var(--input)] text-ink/80 hover:text-ink",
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
                          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-[12.5px] font-medium text-faint transition-colors hover:text-muted">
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
                              placeholder="A line about you…"
                              aria-label="Bio"
                              className={cx(FIELD, "resize-none py-3 text-[15px] leading-relaxed")}
                            />
                            <p className="mt-1 text-right text-[11px] text-faint">{bio.length}/300</p>
                          </div>
                        </details>
                      </div>

                      {errorBanner}

                      <AuthButton type="submit" loading={busy} disabled={!ageOk}>
                        Create account
                      </AuthButton>
                    </>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>

        <div className="pb-safe shrink-0">
          <p className="pb-4 text-center text-[11px] leading-relaxed text-faint lg:pb-0 lg:pt-7">
            {screen === "signup"
              ? "Passwords are hashed before they are stored. Safety controls are on by default."
              : "A calmer place to post photos, videos and thoughts."}
          </p>
        </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

function sanitizeUsername(value: string) {
  return value.replace(/^@+/, "").replace(/[^a-z0-9_]/gi, "").toLowerCase().slice(0, 20);
}

/** Wordmark with a per-letter entrance. */
function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-baseline font-semibold tracking-[-0.05em] text-ink", className)}>
      {"Cliq".split("").map((letter, i) => (
        <span key={i} className="cliq-letter" style={{ animationDelay: `${i * 55}ms` }}>
          {letter}
        </span>
      ))}
      <span
        className="cliq-letter ml-0.5 inline-block h-[0.2em] w-[0.2em] rounded-full bg-[var(--accent)]"
        style={{ animationDelay: "240ms" }}
      />
    </span>
  );
}

/** Four segments that fill as you move through sign-up. */
function StepBar({ active, total }: { active: number; total: number }) {
  return (
    <div
      className="flex items-center gap-1.5"
      role="progressbar"
      aria-label="Sign-up progress"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={active + 1}
    >
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={cx(
            "h-[3px] rounded-full transition-[width,background-color] duration-300 ease-out",
            i === active ? "w-6 bg-[var(--accent)]" : i < active ? "w-3 bg-ink/60" : "w-3 bg-[var(--hairline-strong)]",
          )}
        />
      ))}
    </div>
  );
}

function PageHeader({ title, body }: { title: string; body: string }) {
  return (
    <div className="cliq-rise" style={{ "--delay": "0ms" } as React.CSSProperties}>
      <h1 className="text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">{title}</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{body}</p>
    </div>
  );
}

function RevealField({
  shown,
  onToggle,
  children,
}: {
  shown: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      {children}
      <button
        type="button"
        onClick={onToggle}
        aria-label={shown ? "Hide password" : "Show password"}
        className={cx(
          "absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:text-ink",
          RING,
        )}
      >
        {shown ? <EyeOff size={18} strokeWidth={1.75} /> : <Eye size={18} strokeWidth={1.75} />}
      </button>
    </div>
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
        "cliq-sheen inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-[15px] font-semibold text-[var(--on-accent)] transition-[opacity,transform] duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-35 disabled:active:scale-100",
        RING,
        className,
      )}
    >
      {loading ? <Loader2 size={17} className="animate-spin" /> : null}
      {children}
    </button>
  );
}

/** First page: brand, one promise, two ways in. */
function Welcome({ onCreate, onLogin }: { onCreate: () => void; onLogin: () => void }) {
  return (
    <div className="flex flex-col pt-[7vh] sm:pt-[11vh]">
      <div className="cliq-rise text-center" style={{ "--delay": "0ms" } as React.CSSProperties}>
        <Wordmark className="text-[46px]" />
        <h1 className="mt-6 text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] text-ink">
          Your feed, your crew,
          <br />
          <span className="text-muted">your vibe.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-[300px] text-[14.5px] leading-relaxed text-muted">
          Photos, reels and thoughts — and people who actually get you.
        </p>
      </div>

      <div className="cliq-rise mt-9 space-y-3" style={{ "--delay": "120ms" } as React.CSSProperties}>
        <AuthButton type="button" onClick={onCreate}>
          <UserRound size={17} strokeWidth={2} /> Create account
        </AuthButton>
        <button
          type="button"
          onClick={onLogin}
          className={cx(
            "h-12 w-full rounded-xl border border-[var(--hairline-strong)] text-[15px] font-semibold text-ink transition active:scale-[0.985]",
            RING,
          )}
        >
          I already have an account
        </button>
      </div>

      <p className="cliq-rise mt-6 text-center text-[11.5px] leading-relaxed text-faint" style={{ "--delay": "200ms" } as React.CSSProperties}>
        Takes about 30 seconds · no email needed
      </p>
    </div>
  );
}

/** Two slow colour pools behind the form; decorative only. */
function AuthBackdrop() {
  return (
    <div aria-hidden className="cliq-auth-glow pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[38%] bg-[radial-gradient(90%_100%_at_50%_0%,var(--accent-soft),transparent_72%)]" />
      <div className="cliq-aurora-a absolute -left-28 top-[4%] h-72 w-72 rounded-full bg-[var(--accent)] opacity-40 blur-[110px]" />
      <div className="cliq-aurora-b absolute -right-28 bottom-[6%] h-80 w-80 rounded-full bg-[var(--accent-3)] opacity-30 blur-[120px]" />
    </div>
  );
}
