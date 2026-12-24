/**
 * Media URL helpers shared by every thumbnail surface (Explore, Profile,
 * Notifications, chat embeds).
 *
 * A video URL can never be rendered by `<img>` — that is what produced the
 * broken-image icons in the grids. Cloudinary can hand back a real JPEG poster
 * frame for a video; every other host falls back to a `<video>` element parked
 * on its first frame.
 */

const VIDEO_FILE_RE = /\.(mp4|mov|webm|m4v|ogv)(?=$|\?|#)/i;
const CLOUDINARY_VIDEO = "/video/upload/";
/** First frame, JPEG, auto quality, 600px wide — small enough for a grid tile. */
const POSTER_TRANSFORM = "so_0,f_jpg,q_auto,w_600";

export function isVideoMedia(url: string, type?: string | null): boolean {
  if (!url) return false;
  if (type === "video") return true;
  return url.includes(CLOUDINARY_VIDEO) || VIDEO_FILE_RE.test(url);
}

/**
 * A JPEG poster URL for a video, or `""` when the host cannot produce one.
 *
 * Cloudinary: `/video/upload/v123/clip.mp4` becomes
 * `/video/upload/so_0,f_jpg,q_auto,w_600/v123/clip.jpg`.
 * Non-video URLs are returned untouched.
 */
export function getMediaThumbnail(url: string, type?: string | null): string {
  if (!isVideoMedia(url, type)) return url;
  if (!url.includes(CLOUDINARY_VIDEO)) return "";
  if (/\/upload\/[^/]*\bso_/.test(url)) return url;
  return url.replace(CLOUDINARY_VIDEO, `${CLOUDINARY_VIDEO}${POSTER_TRANSFORM}/`).replace(VIDEO_FILE_RE, ".jpg");
}
