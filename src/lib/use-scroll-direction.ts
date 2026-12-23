"use client";

import { useEffect, useState } from "react";

/**
 * True while the page is scrolling down, false once it scrolls back up.
 *
 * Drives the phone top bar: it slides away as you read and returns the moment
 * you reverse direction, like a native app. Reads are throttled to one per
 * animation frame, and the first ~24px of movement are ignored so a rubber-band
 * bounce cannot flicker the bar.
 */
export function useScrollDirection(threshold = 8) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const delta = y - last;
        if (Math.abs(delta) < threshold) return;
        // Never hide at the very top: the bar belongs there.
        setHidden(delta > 0 && y > 56);
        last = y;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [threshold]);

  return hidden;
}
