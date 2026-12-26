import type { ReactNode } from "react";
import type { EventStage, Overview } from "@/lib/events";

const MOST_FRAMES = 5; // More don't fit beside a name. A number then says how many are left.

/**
 * The sky behind an event. The further the event is, the lighter it gets: night while it is new, and morning when every
 * video is approved. The videos stand on its horizon as frames.
 */
export function EventSky({
  stage,
  videos,
  className = "",
  children,
}: Pick<Overview, "videos"> & {
  stage: EventStage;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`band ${className}`} data-stage={stage}>
      <span aria-hidden="true" className="sky">
        <span className="light" />
        <span className="shade" />
      </span>
      {children}
      <VideoFrames videos={videos} />
      <span aria-hidden="true" className="horizon" />
    </div>
  );
}

/** A tall frame for a reel, a wide one for a YouTube video. It is lit once the video is approved. */
export function VideoFrames({ videos }: Pick<Overview, "videos">) {
  if (videos.length === 0) return null;
  const left = videos.length - MOST_FRAMES;
  return (
    <span aria-hidden="true" className="frames">
      {left > 0 && <span className="text-sm font-medium text-muted">+{left}</span>}
      {videos.slice(0, MOST_FRAMES).map(({ type, stage }, i) => (
        <span
          key={i}
          className={`frame ${type === "reel" ? "" : "is-wide"} ${stage === "approved" ? "is-lit" : ""}`}
        />
      ))}
    </span>
  );
}
