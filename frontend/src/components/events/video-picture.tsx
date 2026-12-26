"use client";

import { Play } from "lucide-react";
import { useState } from "react";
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
  const [failedSrc, setFailedSrc] = useState<string>();
  return (
    // All have the same width, so the titles stand below each other.
    <span
      aria-hidden="true"
      className="flex w-20 shrink-0 justify-center max-[18rem]:hidden sm:w-28"
    >
      <span
        className={`frame is-picture ${type === "reel" ? "" : "is-wide"} ${isLit ? "is-lit" : ""}`}
      >
        {src && failedSrc !== src ? (
          // eslint-disable-next-line @next/next/no-img-element -- already small, and its link is private
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(src)}
            className="size-full object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center bg-navy text-gold">
            <Play className="size-6 fill-current" />
          </span>
        )}
      </span>
    </span>
  );
}
