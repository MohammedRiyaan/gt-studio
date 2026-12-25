"use client";

import { ImageOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import type { Photo } from "@/lib/videos";

const SHORTEST_PAUSE = 60_000; // milliseconds

export function PhotoGrid({ photos }: { photos: Photo[] }) {
  const router = useRouter();
  const lastRefresh = useRef(0);

  // The private links stop working after a while. If the page was open for that long, this gets new ones.
  function handleError() {
    if (Date.now() - lastRefresh.current < SHORTEST_PAUSE) return;
    lastRefresh.current = Date.now();
    router.refresh();
  }

  if (photos.length === 0) return null;
  return (
    <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] sm:gap-3">
      {photos.map(({ id, name, thumbnail }) => (
        <li key={id} className="aspect-square overflow-clip rounded-control bg-line">
          {thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element -- already small, and its link is private
            <img
              src={thumbnail}
              alt={name}
              loading="lazy"
              decoding="async"
              onError={handleError}
              className="size-full object-cover text-sm"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-muted">
              <ImageOff aria-hidden="true" className="size-6 shrink-0" />
              <span className="max-w-full truncate text-sm">{name}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
