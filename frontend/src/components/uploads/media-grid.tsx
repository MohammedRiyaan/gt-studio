"use client";

import { ImageOff, Play, VideoOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Media } from "@/lib/videos";

const SHORTEST_PAUSE = 60_000; // milliseconds

/** Small pictures of photos and clips. Tapping a clip plays it. "isLarge" is for the one clip of a reel. */
export function MediaGrid({ media, isLarge = false }: { media: Media[]; isLarge?: boolean }) {
  const router = useRouter();
  const lastRefresh = useRef(0);
  const [playingId, setPlayingId] = useState<string>();
  const playing = media.find(({ id }) => id === playingId);

  // The private links stop working after a while. If the page was open for that long, this gets new ones.
  function handleError() {
    if (Date.now() - lastRefresh.current < SHORTEST_PAUSE) return;
    lastRefresh.current = Date.now();
    router.refresh();
  }

  // Next.js keeps a page in memory after leaving it. The clip must not go on playing there.
  useEffect(() => () => setPlayingId(undefined), []);

  if (media.length === 0) return null;
  return (
    <>
      <ul
        className={
          isLarge
            ? "mt-6 w-40"
            : "mt-6 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] sm:gap-3"
        }
      >
        {media.map((one) => (
          <li
            key={one.id}
            className={`relative overflow-clip rounded-control bg-line ${isLarge ? "aspect-[9/16]" : "aspect-square"}`}
          >
            <SmallPicture media={one} onError={handleError} />
            {one.kind === "clip" && (
              <button
                type="button"
                aria-label={`Play ${one.name}, ${Math.round(one.seconds ?? 0)} seconds`}
                onClick={() => setPlayingId(one.id)}
                className="absolute inset-0 flex items-end rounded-control p-1.5 transition-colors hover:bg-navy/20 focus-visible:-outline-offset-4 active:bg-navy/30"
              >
                <span className="flex items-center gap-1 rounded-lg bg-navy px-2 py-0.5 text-sm font-medium text-white tabular-nums">
                  <Play aria-hidden="true" className="size-3.5 fill-current" />
                  {formatLength(one.seconds ?? 0)}
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <Dialog
        open={playing !== undefined}
        onClose={() => setPlayingId(undefined)}
        title={playing?.name ?? ""}
        actions={
          <Button variant="secondary" data-autofocus onClick={() => setPlayingId(undefined)}>
            Close
          </Button>
        }
      >
        {playing && <Player key={playing.id} clip={playing} onError={handleError} />}
      </Dialog>
    </>
  );
}

function SmallPicture({ media, onError }: { media: Media; onError: () => void }) {
  const { kind, name, thumbnail } = media;
  if (thumbnail) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already small, and its link is private
      <img
        src={thumbnail}
        alt={kind === "clip" ? "" : name}
        loading="lazy"
        decoding="async"
        onError={onError}
        className="size-full object-cover text-sm"
      />
    );
  }
  const Icon = kind === "clip" ? VideoOff : ImageOff;
  return (
    <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-muted">
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      <span className="max-w-full truncate text-sm">{name}</span>
    </div>
  );
}

function Player({ clip, onError }: { clip: Media; onError: () => void }) {
  // Remembers which link failed, so a new link gets a new chance.
  const [failedLink, setFailedLink] = useState<string>();
  if (failedLink === clip.link) {
    return (
      <p>
        This browser can&apos;t play the clip. It is safely stored, and can still be used for the
        video.
      </p>
    );
  }
  return (
    <video
      src={clip.link}
      poster={clip.thumbnail}
      width={400}
      height={300}
      controls
      autoPlay
      playsInline
      onError={() => {
        setFailedLink(clip.link);
        onError();
      }}
      className="mt-4 h-auto max-h-[55dvh] w-full rounded-control bg-navy"
    />
  );
}

/** 72 seconds: "1:12" */
function formatLength(seconds: number) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
