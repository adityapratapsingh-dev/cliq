/**
 * Tests for the media-thumbnail helpers.
 *
 * These are the decisions behind the Explore / Profile / Notifications tiles:
 * which URLs are videos, and what poster URL Cloudinary should be asked for.
 *
 * Run with:  npm run test:thumbs
 */
import assert from "node:assert/strict";
import { getMediaThumbnail, isVideoMedia } from "../src/lib/media.ts";

let passed = 0;
const check = (label: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log(`  ok   ${label}`);
};

console.log("== video detection ==");

check("mp4 / mov / webm are videos", () => {
  assert.equal(isVideoMedia("https://res.cloudinary.com/demo/video/upload/v1/clip.mp4"), true);
  assert.equal(isVideoMedia("https://example.com/a/b/movie.mov"), true);
  assert.equal(isVideoMedia("https://example.com/a/b/clip.webm"), true);
});

check("images are not videos", () => {
  assert.equal(isVideoMedia("https://res.cloudinary.com/demo/image/upload/v1/photo.jpg"), false);
  assert.equal(isVideoMedia("https://example.com/photo.png", "photo"), false);
});

check("the post type wins for extension-less URLs", () => {
  assert.equal(isVideoMedia("https://cdn.example.com/abc123", "video"), true);
  assert.equal(isVideoMedia("https://cdn.example.com/abc123"), false);
});

check("empty input is not a video", () => {
  assert.equal(isVideoMedia(""), false);
  assert.equal(isVideoMedia("", "video"), false);
});

console.log("\n== poster URLs ==");

check("cloudinary video gains a start-offset JPEG transform", () => {
  assert.equal(
    getMediaThumbnail("https://res.cloudinary.com/cliq/video/upload/v1700000000/reels/clip.mp4", "video"),
    "https://res.cloudinary.com/cliq/video/upload/so_0,f_jpg,q_auto,w_600/v1700000000/reels/clip.jpg",
  );
});

check("mov and webm also become jpg", () => {
  assert.equal(
    getMediaThumbnail("https://res.cloudinary.com/cliq/video/upload/v1/a.mov"),
    "https://res.cloudinary.com/cliq/video/upload/so_0,f_jpg,q_auto,w_600/v1/a.jpg",
  );
  assert.equal(
    getMediaThumbnail("https://res.cloudinary.com/cliq/video/upload/v1/a.webm"),
    "https://res.cloudinary.com/cliq/video/upload/so_0,f_jpg,q_auto,w_600/v1/a.jpg",
  );
});

check("query strings survive the extension swap", () => {
  assert.equal(
    getMediaThumbnail("https://res.cloudinary.com/cliq/video/upload/v1/a.mp4?x=1"),
    "https://res.cloudinary.com/cliq/video/upload/so_0,f_jpg,q_auto,w_600/v1/a.jpg?x=1",
  );
});

check("an existing start-offset transform is not duplicated", () => {
  const url = "https://res.cloudinary.com/cliq/video/upload/so_2,f_jpg,q_auto,w_600/v1/a.jpg";
  assert.equal(getMediaThumbnail(url, "video"), url);
});

check("non-cloudinary videos have no poster", () => {
  assert.equal(getMediaThumbnail("https://cdn.example.com/reel.mp4", "video"), "");
});

check("images are returned untouched", () => {
  const url = "https://res.cloudinary.com/cliq/image/upload/v1/photo.jpg";
  assert.equal(getMediaThumbnail(url, "photo"), url);
  assert.equal(getMediaThumbnail("https://example.com/pic.png"), "https://example.com/pic.png");
});

check("empty input returns empty", () => {
  assert.equal(getMediaThumbnail(""), "");
});

console.log(`\n${passed} checks passed`);
