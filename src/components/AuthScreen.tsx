"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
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
import { Avatar } from "@/components/ui/Primitives";
import type { PublicUser, SessionUser } from "@/types/cliq";
import { cx } from "@/lib/utils";

type Screen = "welcome" | "login" | "signup";

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const TOTAL_STEPS = 3;

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[15px] text-white outline-none transition placeholder:text-zinc-600 hover:border-white/15 focus:border-[var(--accent-2)] focus:bg-white/[0.05] focus:shadow-[0_0_0_4px_var(--accent-soft)]";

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
  const [interests, setInterests] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  const usernameOk = USERNAME_RE.test(username);
  const nameOk = displayName.trim().length > 0;
  const passwordOk = password.length >= 6;
  const ageValue = Number(age);
  const ageOk = age.trim() === "" || (Number.isFinite(ageValue) && ageValue >= 13 && ageValue <= 120);

  const stepValid =
    screen === "login"
      ? Boolean(username.trim() && password)
      : step === 0
        ? usernameOk && nameOk
        : step === 1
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
      const message = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(message);
      setShakeKey((key) => key + 1);
      // A taken handle can only be fixed on the first step.
      if (err instanceof ApiClientError && err.status === 409 && screen === "signup") {
        setAttempted(false);
        setDir(-1);
        setStep(0);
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
      className="cliq-shake rounded-xl border border-[#ff3040]/35 bg-[#ff3040]/10 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#ff9aa2]"
    >
      {error}
    </p>
  ) : null;

  return (
    <div className="relative flex min-h-dvh bg-[#09090b] text-zinc-100">
      <BrandPanel />

      <div className="relative flex w-full flex-1 items-center justify-center px-4 py-8 sm:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(80%_100%_at_50%_0%,var(--accent-soft),transparent_70%)] lg:hidden"
        />

        <div className="relative w-full max-w-[400px]">
          <div className="rounded-3xl border border-white/[0.07] bg-[#0d0d10]/90 p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-7">
            <header className="flex items-center justify-between gap-3">
              <Wordmark className="text-xl" />
              {screen === "signup" ? (
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                  Step {step + 1} of {TOTAL_STEPS}
                </span>
              ) : null}
            </header>

            {screen === "signup" ? (
              <div className="mt-4 flex gap-1.5" aria-hidden>
                {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
                  <span
                    key={i}
                    className={cx(
                      "h-1 flex-1 rounded-full transition-all duration-500",
                      i <= step ? "bg-[var(--accent-2)]" : "bg-white/10",
                    )}
                  />
                ))}
              </div>
            ) : null}

            <div className="mt-6">
              <div key={`${screen}-${step}`} className={dir === 1 ? "cliq-step-forward" : "cliq-step-back"}>
                {screen === "welcome" ? (
                  <Welcome onCreate={() => goTo("signup", 0, 1)} onLogin={() => goTo("login", 0, 1)} />
                ) : screen === "login" ? (
                  <form onSubmit={submit} noValidate className="space-y-4">
                    <BackButton onClick={back} />

                    <div>
                      <h1 className="text-[22px] font-semibold tracking-tight text-white">Welcome back</h1>
                      <p className="mt-1 text-sm text-zinc-500">Log in to pick up where you left off.</p>
                    </div>

                    <div className="space-y-2.5">
                      <IconField icon={<AtSign size={16} strokeWidth={1.75} />}>
                        <input
                          value={username}
                          onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                          autoComplete="username"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder="Username"
                          className={cx(inputClass, "pl-10")}
                        />
                      </IconField>

                      <IconField icon={<Lock size={16} strokeWidth={1.75} />}>
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="current-password"
                          placeholder="Password"
                          className={cx(inputClass, "pl-10 pr-11")}
                        />
                        <RevealButton shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                      </IconField>
                    </div>

                    {errorBanner}

                    <AuthButton type="submit" loading={busy} disabled={!username.trim() || !password}>
                      Log in
                    </AuthButton>

                    <p className="pt-1 text-center text-xs text-zinc-500">
                      New to Cliq?{" "}
                      <button
                        type="button"
                        onClick={() => goTo("signup", 0, 1)}
                        className="font-semibold text-[var(--accent-3)] transition hover:text-white"
                      >
                        Create an account
                      </button>
                    </p>
                  </form>
                ) : (
                  <form onSubmit={submit} noValidate className="space-y-4">
                    <BackButton onClick={back} />

                    {step === 0 ? (
                      <>
                        <StepHeading title="Claim your @handle" body="This is how friends find you." />

                        <div className="flex items-center gap-4">
                          <label className="group relative cursor-pointer">
                            <Avatar user={preview} size={62} />
                            <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-[#1c1c22] text-zinc-200 shadow-lg transition group-hover:border-transparent group-hover:bg-[var(--accent)] group-hover:text-white">
                              <Camera size={12} strokeWidth={2} />
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              aria-label="Upload profile photo"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () =>
                                  setAvatarUrl(typeof reader.result === "string" ? reader.result : "");
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>

                          <div className="min-w-0 flex-1">
                            <input
                              value={displayName}
                              onChange={(e) => setDisplayName(e.target.value)}
                              maxLength={60}
                              autoComplete="name"
                              placeholder="Full name"
                              className={inputClass}
                            />
                            <p className="mt-1.5 pl-1 text-[11px] text-zinc-600">Shown on your profile.</p>
                          </div>
                        </div>

                        <div>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-medium text-zinc-500">
                              @
                            </span>
                            <input
                              value={username}
                              onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                              autoComplete="username"
                              autoCapitalize="none"
                              spellCheck={false}
                              placeholder="username"
                              className={cx(inputClass, "pl-9")}
                            />
                          </div>
                          <p
                            className={cx(
                              "mt-1.5 pl-1 text-[11px]",
                              attempted && !usernameOk ? "text-[#ff9aa2]" : "text-zinc-600",
                            )}
                          >
                            {attempted && !usernameOk
                              ? "Use 3–20 characters: letters, numbers or underscores."
                              : usernameOk
                                ? `@${username}`
                                : "3–20 characters: letters, numbers or underscores."}
                          </p>
                        </div>

                        {errorBanner}

                        <AuthButton type="submit">
                          Continue <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                        </AuthButton>
                      </>
                    ) : step === 1 ? (
                      <>
                        <StepHeading title="Lock it down" body="At least 6 characters. Longer is stronger." />

                        <IconField icon={<Lock size={16} strokeWidth={1.75} />}>
                          <input
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="new-password"
                            placeholder="Create a password"
                            className={cx(inputClass, "pl-10 pr-11")}
                          />
                          <RevealButton shown={showPassword} onToggle={() => setShowPassword((v) => !v)} />
                        </IconField>

                        <div className="space-y-1.5">
                          <div className="flex gap-1">
                            {Array.from({ length: 4 }).map((_, i) => (
                              <span
                                key={i}
                                className="h-1 flex-1 rounded-full transition-all duration-300"
                                style={{
                                  background:
                                    password && i < strength
                                      ? STRENGTH_TONES[strength]
                                      : "rgba(255,255,255,0.1)",
                                }}
                              />
                            ))}
                          </div>
                          <p className="text-[11px] text-zinc-600">
                            {password ? STRENGTH_LABELS[strength] : "Mix letters, numbers and symbols."}
                          </p>
                        </div>

                        {errorBanner}

                        <AuthButton type="submit" disabled={!passwordOk}>
                          Continue <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                        </AuthButton>
                      </>
                    ) : (
                      <>
                        <StepHeading title="Make it yours" body="Optional — you can change this later." />

                        <div className="flex items-center gap-3">
                          <div className="w-[5.5rem]">
                            <input
                              value={age}
                              onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
                              inputMode="numeric"
                              placeholder="Age"
                              aria-label="Age"
                              className={inputClass}
                            />
                          </div>
                          <p
                            className={cx(
                              "text-[11px]",
                              attempted && !ageOk ? "text-[#ff9aa2]" : "text-zinc-600",
                            )}
                          >
                            {attempted && !ageOk ? "Age must be 13–120." : "Keeps the feed age-appropriate."}
                          </p>
                        </div>

                        <div>
                          <textarea
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            rows={3}
                            maxLength={300}
                            placeholder="Write a short bio…"
                            aria-label="Bio"
                            className={cx(inputClass, "resize-none leading-relaxed")}
                          />
                          <p className="mt-1 text-right text-[11px] text-zinc-600">{bio.length}/300</p>
                        </div>

                        <div>
                          <p className="mb-2 text-xs font-medium text-zinc-500">Pick a few interests</p>
                          <div className="flex flex-wrap gap-1.5">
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
                                    "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95",
                                    active
                                      ? "bg-white text-black shadow-[0_6px_16px_-8px_rgba(255,255,255,0.6)]"
                                      : "bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200",
                                  )}
                                >
                                  {active ? <Check size={12} strokeWidth={3} /> : null}
                                  {interest}
                                </button>
                              );
                            })}
                          </div>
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

          <p className="mt-5 px-3 text-center text-[11px] leading-relaxed text-zinc-600">
            Passwords are hashed before they are stored. Cliq is built for ages 13–19 with safety controls on by
            default.
          </p>
        </div>
      </div>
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
      className="group -ml-1 inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-medium text-zinc-500 transition hover:text-white"
    >
      <ArrowLeft size={14} className="transition group-hover:-translate-x-0.5" /> Back
    </button>
  );
}

function StepHeading({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-tight text-white">{title}</h1>
      <p className="mt-1 text-sm text-zinc-500">{body}</p>
    </div>
  );
}

function IconField({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500">{icon}</span>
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
      className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
    >
      {shown ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
    </button>
  );
}

function AuthButton({
  children,
  loading,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      className={cx(
        "group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-sm font-semibold text-white shadow-[0_12px_30px_-14px_var(--accent)] transition-all duration-200 hover:bg-[var(--accent-2)] hover:shadow-[0_16px_36px_-14px_var(--accent)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[var(--accent)] disabled:active:scale-100",
        className,
      )}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
      {children}
    </button>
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
          <span className="text-zinc-500">Share your vibe.</span>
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

      <p className="relative text-[11px] text-zinc-600">Built for ages 13–19 · Safety on by default.</p>
    </aside>
  );
}

function Feature({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-[var(--accent-3)]">
        {icon}
      </span>
      <span>
        <span className="block text-sm font-medium text-zinc-200">{title}</span>
        <span className="block text-xs leading-relaxed text-zinc-500">{body}</span>
      </span>
    </li>
  );
}

function PreviewCards() {
  return (
    <div aria-hidden className="relative mt-8 h-[240px] w-full">
      <div
        className="cliq-float absolute left-0 top-2 w-[250px] rounded-2xl border border-white/[0.08] bg-[#101014]/95 p-4 shadow-[0_30px_60px_-30px_rgba(0,0,0,1)]"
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
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-zinc-400">
            #Gaming
          </span>
          <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-medium text-zinc-400">
            #LateNight
          </span>
        </div>
      </div>

      <div
        className="cliq-float absolute right-0 top-28 w-[200px] rounded-2xl border border-white/[0.08] bg-[#101014]/95 p-3.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,1)]"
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
        <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">Keep the chat alive with your Cliq.</p>
      </div>
    </div>
  );
}

function Welcome({ onCreate, onLogin }: { onCreate: () => void; onLogin: () => void }) {
  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-tight text-white">Get started</h1>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">
        A calmer place to post photos, videos and thoughts — and to find people who match your vibe.
      </p>

      <div className="mt-7 space-y-2.5">
        <AuthButton type="button" onClick={onCreate}>
          <UserRound size={16} strokeWidth={2} /> Create account
        </AuthButton>
        <button
          type="button"
          onClick={onLogin}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.02] text-sm font-semibold text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.06] active:scale-[0.985]"
        >
          I already have an account
        </button>
      </div>

      <p className="mt-6 text-center text-[11px] text-zinc-600">Takes about 30 seconds. No email needed.</p>
    </div>
  );
}
