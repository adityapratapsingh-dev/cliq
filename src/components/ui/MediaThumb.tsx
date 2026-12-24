"use client";

import { useState } from "react";
import { Image as ImageIcon, Play } from "lucide-react";
import { getMediaThumbnail, isVideoMedia } from "@/lib/media";
import { cx } from "@/lib/utils";

/**
 * A single media thumbnail that never shows a broken-image icon.
 *
 * Images render as `<img>`. Videos first try a Cloudinary poster frame; when
 * that is unavailable (or the poster fails) they fall back to a muted `<video>`
 * parked on frame 0.1s, which browsers paint as a still.
 */
export function MediaThumb({
  url,
  type,
  alt = "",
  className,
  badge = true,
  eager = false,
}: {
  url?: string | null;
  /** Post type — `"video"` forces the video path even for extension-less URLs. */
  type?: string | null;
  alt?: string;
  /** Classes for the media element itself (usually `h-full w-full object-cover`). */
  className?: string;
  /** Small reel glyph in the corner. Defaults to on for videos. */
  badge?: boolean;
  eager?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const src = url ?? "";
  const video = isVideoMedia(src, type);
  const poster = getMediaThumbnail(src, type);

  if (!src || broken) {
    return (
      <span className="grid h-full w-full place-items-center bg-[var(--media-backdrop)] text-faint">
        <ImageIcon size={20} strokeWidth={1.5} />
      </span>
    );
  }

  const mediaClass = cx("h-full w-full object-cover", className);

  return (
    <span className="relative block h-full w-full overflow-hidden bg-[var(--media-backdrop)]">
      {video && !poster ? (
        <video
          src={`${src}#t=0.1`}
          preload="metadata"
          muted
          playsInline
          className={mediaClass}
          onError={() => setBroken(true)}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={video ? poster : src}
          alt={alt}
          className={mediaClass}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setBroken(true)}
        />
      )}

      {video && badge ? (
        <span className="pointer-events-none absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
          <Play size={9} fill="currentColor" className="ml-px" />
        </span>
      ) : null}
    </span>
  );
}
