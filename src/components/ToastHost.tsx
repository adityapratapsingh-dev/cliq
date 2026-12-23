"use client";

import { Check, Info, AlertTriangle } from "lucide-react";
import { useCliq } from "@/components/CliqProvider";
import { cx } from "@/lib/utils";

export function ToastHost() {
  const { toasts, dismissToast } = useCliq();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-8">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismissToast(t.id)}
          className={cx(
            "cliq-toast pointer-events-auto inline-flex max-w-sm items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold shadow-2xl",
            t.tone === "success"
              ? "border-[var(--up)]/40 bg-[var(--up)]/15 text-[var(--up)]"
              : t.tone === "danger"
                ? "border-[var(--like)]/40 bg-[var(--like)]/15 text-[var(--like)]"
                : "border-hairline-strong/70 bg-surface text-ink",
          )}
        >
          {t.tone === "success" ? (
            <Check size={15} />
          ) : t.tone === "danger" ? (
            <AlertTriangle size={15} />
          ) : (
            <Info size={15} />
          )}
          <span className="text-left">{t.text}</span>
        </button>
      ))}
    </div>
  );
}
