"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { countVideo } from "@/components/count-downloads";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { VideoType } from "@/lib/event-rules";

/**
 * Plays a finished video. Its private link stops working after a while, and the page gets new ones all the time. This
 * keeps the first one, because a new one would start the video from the beginning. Only when the link no longer works,
 * "getLink" asks for a new one, and the video goes on at the same place.
 */
export function VideoPlayer({
  renderId,
  link,
  picture,
  type,
  label,
  getLink,
}: {
  renderId: string;
  link: string;
  /** Stands in the player until the video plays */
  picture?: string;
  type: VideoType;
  label: string;
  getLink: () => Promise<string | undefined>;
}) {
  const player = useRef<HTMLVideoElement>(null);
  const [current, setCurrent] = useState(link);
  const [poster] = useState(picture); // Also the first one, or it would be loaded again and again.
  const [hasFailed, setHasFailed] = useState(false);
  // The browser's own "paused" is already true when it reports a broken link.
  const isPlaying = useRef(false);
  /** Where to go on after getting a new link */
  const place = useRef({ seconds: 0, isPlaying: false });
  const ambient = useRef<HTMLCanvasElement>(null);
  const isReel = type === "reel";

  async function handleError() {
    const { currentTime } = player.current!;
    // If the new link fails before the video has loaded, the place from before still counts.
    if (currentTime > 0) place.current = { seconds: currentTime, isPlaying: isPlaying.current };
    const newLink = await getLink();
    if (newLink && newLink !== current) setCurrent(newLink);
    else setHasFailed(true);
  }

  // The video can fail while the page is still being prepared, before "onError" below is listening.
  const checkForError = useEffectEvent(() => {
    if (player.current?.error) handleError();
  });
  useEffect(() => {
    checkForError();
    // Next.js keeps a page in memory after leaving it. The video must not go on playing there.
    const element = player.current;
    return () => element?.pause();
  }, [hasFailed]);

  async function handleTryAgain() {
    setCurrent((await getLink()) ?? current);
    setHasFailed(false);
  }

  /** The light around the video has the colours of its picture: a tiny copy of it, which the CSS blurs. */
  function paintAmbient() {
    const { width, height } = ambient.current!;
    ambient.current!.getContext("2d")?.drawImage(player.current!, 0, 0, width, height);
  }

  function handleLoaded() {
    const { seconds, isPlaying: goOn } = place.current;
    if (seconds > 0) player.current!.currentTime = seconds;
    if (goOn) player.current!.play().catch(() => {}); // The browser may want a tap first.
    place.current = { seconds: 0, isPlaying: false };
  }

  if (hasFailed) {
    return (
      <div role="alert" className="space-y-3 px-4 sm:px-0">
        <Notice tone="error">
          The video can&apos;t be loaded. Either your internet is off, or today&apos;s free
          downloads from the storage are used up. Those start again at 5:30 in the morning.
        </Notice>
        <Button variant="secondary" icon={<RotateCw aria-hidden="true" />} onClick={handleTryAgain}>
          Load video
        </Button>
      </div>
    );
  }
  return (
    <>
      <canvas ref={ambient} width={32} height={18} aria-hidden="true" className="ambient" />
      <video
        ref={player}
        poster={poster}
        // Without a picture, Safari shows a white box until the video plays. Starting a tiny bit later makes it show the
        // first moment of the video. With a picture that would only take the picture away.
        src={poster ? current : `${current}#t=0.001`}
        width={isReel ? 1080 : 1920}
        height={isReel ? 1920 : 1080}
        aria-label={label}
        controls
        controlsList="nodownload" // Downloading has its own button, and only after the approval.
        preload="metadata"
        playsInline
        onPlay={() => (isPlaying.current = true)}
        onPause={() => (isPlaying.current = false)}
        onError={handleError}
        onProgress={({ currentTarget }) => countVideo("render", renderId, currentTarget)}
        onLoadedMetadata={handleLoaded}
        onLoadedData={paintAmbient}
        onSeeked={paintAmbient}
        onTimeUpdate={({ currentTarget }) => {
          paintAmbient();
          countVideo("render", renderId, currentTarget);
        }}
        className="h-auto w-full bg-navy"
      />
    </>
  );
}
