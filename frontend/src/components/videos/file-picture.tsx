import { ImageOff, VideoOff } from "lucide-react";
import { SmallPicture } from "@/components/small-picture";
import type { Media } from "@/lib/videos";

/** The small picture of a photo or clip in a list. Shows a symbol if there is none. */
export function FilePicture({ src, kind }: { src?: string; kind: Media["kind"] }) {
  const Icon = kind === "clip" ? VideoOff : ImageOff;
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-clip rounded-control bg-line text-muted">
      <SmallPicture src={src} instead={<Icon aria-hidden="true" className="size-5" />} />
    </div>
  );
}
