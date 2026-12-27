import type { CSSProperties, ReactNode } from "react";
import type { EventStage, Overview } from "@/lib/events";

const MOST_FRAMES = 5; // More would be a crowd. A number says how many are left.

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

/**
 * A tall frame for a reel, a wide one for a YouTube video. It is lit once the video is approved. In a sky, the newest
 * stands on the right, and first-light.css shows as many as there is room for.
 */
export function VideoFrames({ videos }: Pick<Overview, "videos">) {
  if (videos.length === 0) return null;
  return (
    <span aria-hidden="true" className="frames">
      {videos.slice(0, MOST_FRAMES).map(({ type, stage }, i) => {
        const count = i + 1;
        const room = roomFor(videos, count);
        const next = count < MOST_FRAMES ? roomFor(videos, count + 1) : 99; // There is no next frame.
        return (
          <span
            key={i}
            data-left={videos.length - count || undefined}
            style={{ "--room": room, "--next": next } as CSSProperties}
            className={`frame ${type === "reel" ? "" : "is-wide"} ${stage === "approved" ? "is-lit" : ""}`}
          />
        );
      })}
    </span>
  );
}

/** The room that the first "count" frames need, measured in wide frames. If some are left, the number needs room too. */
function roomFor(videos: Overview["videos"], count: number): number {
  const frames = videos
    .slice(0, count)
    .reduce((sum, { type }) => sum + (type === "reel" ? 0.5 : 1), 0);
  if (count === videos.length) return frames;
  const withNumber = frames + 0.6;
  // The last reel is narrower than the number. If it fits, this frame must be shown too.
  return count < MOST_FRAMES ? Math.min(withNumber, roomFor(videos, count + 1)) : withNumber;
}
