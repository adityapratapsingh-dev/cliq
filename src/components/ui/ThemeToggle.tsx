"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { cx } from "@/lib/utils";

/**
 * Monochrome theme switch. Renders the icon of the theme it will switch *to*,
 * which is the convention people already expect from system toggles.
 */
export function ThemeToggle({ className, size = 20 }: { className?: string; size?: number }) {
  const { theme, toggleTheme } = useTheme();
  const next = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className={cx(
        "grid place-items-center rounded-full text-ink/70 transition-transform duration-150 hover:text-ink active:scale-90",
        className,
      )}
    >
      {theme === "dark" ? <Sun size={size} strokeWidth={1.75} /> : <Moon size={size} strokeWidth={1.75} />}
    </button>
  );
}
