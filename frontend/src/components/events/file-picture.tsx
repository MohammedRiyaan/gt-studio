"use client";

import { ImageOff, VideoOff } from "lucide-react";
import { useState } from "react";
import type { Media } from "@/lib/videos";

/** The small picture of a photo or clip in a list. Shows a symbol if there is none. */
export function FilePicture({ src, kind }: { src?: string; kind: Media["kind"] }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const Icon = kind === "clip" ? VideoOff : ImageOff;
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-clip rounded-control bg-line text-muted">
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
        <Icon aria-hidden="true" className="size-5" />
      )}
    </div>
  );
}
