import { RectangleHorizontal, RectangleVertical } from "lucide-react";
import type { VideoType } from "@/lib/event-rules";

/** A tall frame for a reel and a wide one for a YouTube video. Always shown next to the type's name. */
export function VideoShape({ type }: { type: VideoType }) {
  const Icon = type === "reel" ? RectangleVertical : RectangleHorizontal;
  return <Icon aria-hidden="true" strokeWidth={1.75} className="size-7 shrink-0 text-navy" />;
}
