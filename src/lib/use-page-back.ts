"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Native-feeling back for pushed pages (conversation, lounge, notifications).
 *
 * Opening a page pushes one history entry so the phone's back gesture/button
 * closes the page instead of leaving the app. `close` pops that entry, which
 * lets `popstate` do the closing — so the button and the gesture share one path.
 */
export function usePageBack(open: boolean, onClose: () => void): () => void {
  const pushed = useRef(false);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    pushed.current = true;
    window.history.pushState({ cliqPage: true }, "");

    const onPop = () => {
      pushed.current = false;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);

    return () => {
      window.removeEventListener("popstate", onPop);
      if (pushed.current) {
        pushed.current = false;
        window.history.back();
      }
    };
  }, [open]);

  return useCallback(() => {
    if (pushed.current) window.history.back();
    else closeRef.current();
  }, []);
}
