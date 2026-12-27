import { Play } from "lucide-react";
import { SmallPicture } from "@/components/small-picture";
import type { VideoType } from "@/lib/event-rules";

/** A small picture of a video in the frame of its type. Without a picture there is a play sign. */
export function VideoPicture({
  type,
  src,
  isLit,
}: {
  type: VideoType;
  src?: string;
  /** The video is approved */
  isLit: boolean;
}) {
  return (
    // All have the same width, so the titles stand below each other.
    <span
      aria-hidden="true"
      className="flex w-20 shrink-0 justify-center max-[18rem]:hidden sm:w-28"
    >
      <span
        className={`frame is-picture ${type === "reel" ? "" : "is-wide"} ${isLit ? "is-lit" : ""}`}
      >
        <SmallPicture
          src={src}
          instead={
            <span className="flex size-full items-center justify-center bg-navy text-gold">
              <Play className="size-6 fill-current" />
            </span>
          }
        />
      </span>
    </span>
  );
}
