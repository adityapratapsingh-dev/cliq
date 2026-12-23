"use client";

import { Modal } from "@/components/ui/Primitives";
import { SCORE_TIERS, SCORE_WEIGHTS, type ScoreBreakdown } from "@/lib/cliq-score";
import { cx, formatCount } from "@/lib/utils";

/**
 * Cliq Score breakdown.
 *
 * Shows the current rank badge, progress to the next tier, and exactly which
 * activities produced the points — so the score feels earned rather than opaque.
 */
export function ScoreBreakdownModal({
  open,
  onClose,
  breakdown,
}: {
  open: boolean;
  onClose: () => void;
  breakdown: ScoreBreakdown;
}) {
  const rows = [
    { label: "Posts published", detail: `${breakdown.posts.count} × ${SCORE_WEIGHTS.post}`, points: breakdown.posts.points },
    { label: "Cliq friends", detail: `${breakdown.friends.count} × ${SCORE_WEIGHTS.friend}`, points: breakdown.friends.points },
    {
      label: "Likes & upgrades received",
      detail: `${breakdown.engagement.count} × ${SCORE_WEIGHTS.engagement}`,
      points: breakdown.engagement.points,
    },
    {
      label: "Daily Note dropped",
      detail: breakdown.note.active ? `active × ${SCORE_WEIGHTS.note}` : "not set",
      points: breakdown.note.points,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cliq Score"
      subtitle="How your activity adds up"
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {/* Rank badge + total */}
        <div className="flex items-center gap-4 rounded-2xl border border-hairline bg-surfacedigo-600/20 to-transparent p-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--accent)]/25 text-3xl">
            {breakdown.tier.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-black text-ink">{breakdown.tier.name}</p>
            <p className="text-[11px] text-muted">{breakdown.tier.blurb}</p>
            <p className="mt-1 text-2xl font-black tabular-nums text-ink/80">
              {formatCount(breakdown.total)}
            </p>
          </div>
        </div>

        {/* Progress to next tier */}
        {breakdown.nextTier ? (
          <div className="rounded-2xl border border-hairline bg-surface p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-ink/70">
                {breakdown.tier.emoji} {breakdown.tier.name}
              </span>
              <span className="text-muted">
                {breakdown.nextTier.emoji} {breakdown.nextTier.name}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500"
                style={{ width: `${breakdown.progress}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted">
              <span className="font-bold text-ink/70">{breakdown.toNext} points</span> to{" "}
              {breakdown.nextTier.name}
            </p>
          </div>
        ) : (
          <p className="rounded-2xl border border-[var(--down)]/40 bg-[var(--down)]/10 px-3.5 py-2.5 text-center text-[11px] font-semibold text-[var(--down)]">
            Top tier reached — you are a Cliq Legend
          </p>
        )}

        {/* Breakdown rows */}
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between rounded-xl border border-hairline bg-surface px-3.5 py-2.5"
            >
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink/90">{row.label}</span>
                <span className="block text-[10px] text-muted">{row.detail}</span>
              </span>
              <span className={cx("shrink-0 text-sm font-black tabular-nums", row.points > 0 ? "text-[var(--up)]" : "text-faint")}>
                {row.points > 0 ? `+${row.points}` : "0"}
              </span>
            </div>
          ))}
        </div>

        {/* Tier ladder */}
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted">Ranks</p>
          <div className="flex flex-wrap gap-1.5">
            {SCORE_TIERS.map((tier) => {
              const reached = breakdown.total >= tier.min;
              return (
                <span
                  key={tier.name}
                  className={cx(
                    "rounded-full border px-2.5 py-1 text-[10px] font-bold",
                    reached
                      ? "border-hairline-strong bg-[var(--accent-soft)] text-ink/80"
                      : "border-hairline text-muted",
                  )}
                >
                  {tier.emoji} {tier.name} · {tier.min}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
