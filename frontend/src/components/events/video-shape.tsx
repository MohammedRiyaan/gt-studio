import type { VideoType } from "@/lib/event-rules";

/**
 * A tall frame for a reel and a wide one for a YouTube video, like in the sky of an event. Always shown next to the
 * type's name. "isLit": the video is approved.
 */
export function VideoShape({
  type,
  isLit = false,
  className = "w-14 justify-center",
}: {
  type: VideoType;
  isLit?: boolean;
  /** In a list, all shapes have the same width, so the names stand below each other. */
  className?: string;
}) {
  return (
    // Below 18rem (a phone with very large text), the words need the whole width.
    <span
      aria-hidden="true"
      className={`flex h-9 shrink-0 items-end max-[18rem]:hidden ${className}`}
    >
      <span className={`frame ${type === "reel" ? "" : "is-wide"} ${isLit ? "is-lit" : ""}`} />
    </span>
  );
}
