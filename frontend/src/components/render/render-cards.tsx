"use client";

import { Clapperboard, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { StatusLabel } from "@/components/ui/status-label";
import { VideoStatus } from "@/components/videos/video-status";
import type { VideoType } from "@/lib/event-rules";
import { QUALITY_NAMES, type RenderStatus, USUAL_TIME } from "@/lib/render-rules";
import type { Laptop, Render, Renders } from "@/lib/renders";
import type { Media } from "@/lib/videos";
import { FinishedVideo } from "./finished-video";
import { RenderReport } from "./render-report";
import { RepeatButton } from "./repeat-button";
import { useLiveRender } from "./use-live-render";
import { RenderStage } from "./video-stage";

/**
 * The renders of a video, which change by themselves: the finished video, and above it the state of the newest render
 * if that one isn't finished.
 */
export function RenderCards({
  video,
  media,
  startPage,
  canEdit,
  ...fromPage
}: {
  video: { id: string; type: VideoType; title: string };
  media: Media[];
  renders: Renders;
  /** Missing for the demo account */
  laptop?: Laptop;
  startPage: string;
  canEdit: boolean;
}) {
  const { renders, laptop, isActive, ask } = useLiveRender(video.id, fromPage, canEdit);
  const { newest, finished, approvedBefore } = renders;
  const [hasWaited, setHasWaited] = useState(false);
  if (isActive && !hasWaited) setHasWaited(true);
  const isDone = newest?.status === "done";
  const hasFailed = newest?.status === "failed";
  const hasMedia = media.some(({ isRemoved }) => !isRemoved);

  // "Retry" and "Make final video" disappear when they are pressed. The keyboard goes on at the new state.
  const heading = useRef<HTMLHeadingElement>(null);
  const isRepeated = useRef(false);
  useEffect(() => {
    if (isActive && isRepeated.current) heading.current?.focus();
    isRepeated.current = false;
  }, [isActive]);
  function handleRepeated() {
    isRepeated.current = true;
    return ask();
  }

  return (
    <>
      {!isDone && (newest || canEdit) && (
        <section className="mt-8">
          {isActive && (
            <RenderStage type={video.type} isRendering={newest?.status === "rendering"} />
          )}
          <h2 ref={heading} tabIndex={-1} className={`mb-3 heading ${isActive ? "mt-6" : ""}`}>
            Render
          </h2>
          {/* aria-live: screen readers read out what has changed. */}
          <div aria-live="polite" className="space-y-3">
            {newest ? (
              <RenderState render={newest} />
            ) : (
              <p className="text-muted">{explain(hasMedia)}</p>
            )}
            {laptop && !laptop.isOnline ? (
              <LaptopOffline lastSeen={laptop.lastSeen} status={newest?.status} />
            ) : (
              isActive &&
              newest && (
                <p className="max-w-prose text-muted">{whatHappensNow(newest, video.type)}</p>
              )
            )}
          </div>
          {canEdit && hasMedia && !isActive && (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              {hasFailed && <RepeatButton videoId={video.id} onDone={handleRepeated} />}
              <ButtonLink
                href={startPage}
                variant={hasFailed ? "secondary" : "primary"}
                icon={!hasFailed && <Clapperboard aria-hidden="true" />}
              >
                {hasFailed ? "Change quality or music" : "Start render"}
              </ButtonLink>
            </div>
          )}
          {/* With one file, the reason above already says everything. */}
          {hasFailed && newest.counts && !newest.counts.reason && (
            <div className="mt-6">
              <RenderReport
                key={newest.id}
                videoId={video.id}
                renderId={newest.id}
                counts={newest.counts}
                media={media}
              />
            </div>
          )}
        </section>
      )}
      {finished && (
        <FinishedVideo
          video={video}
          media={media}
          finished={finished}
          approvedBefore={approvedBefore}
          isNewest={isDone}
          isFresh={isDone && hasWaited}
          startPage={startPage}
          canEdit={canEdit}
          ask={ask}
          onRepeated={handleRepeated}
        />
      )}
    </>
  );
}

const explain = (hasMedia: boolean) =>
  hasMedia
    ? "Check what is used below, then start the render. The render laptop makes the video."
    : "First choose below what to show. Then the render laptop can make the video.";

function whatHappensNow({ status, quality }: Render, type: VideoType) {
  const time = USUAL_TIME[type][quality];
  return status === "queued"
    ? `The render laptop begins as soon as it is free. Then it usually takes ${time}.`
    : `The render laptop is making the video. This usually takes ${time}. You can close this page meanwhile.`;
}

function RenderState({ render: { status, quality, startedAt, error } }: { render: Render }) {
  if (status === "done") return null; // Then the finished video is shown instead.
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <VideoStatus status={status} />
        <p className="text-muted">
          {QUALITY_NAMES[quality]}, {startedAt}
        </p>
      </div>
      {status === "failed" && (
        <p className="max-w-prose wrap-anywhere">{error ?? "The render laptop gave no reason."}</p>
      )}
    </>
  );
}

function LaptopOffline({ lastSeen, status }: { lastSeen?: string; status?: RenderStatus }) {
  const next = {
    queued: "The video is made when the laptop is running again.",
    rendering: "The video is finished when the laptop is running and online again.",
    other: "A render you start now waits until the laptop is running again.",
  };
  return (
    <div className="space-y-2">
      <StatusLabel tone="warning" icon={WifiOff}>
        Render laptop offline
      </StatusLabel>
      <p className="max-w-prose text-muted">
        {lastSeen && `Last seen ${lastSeen}. `}
        {status === "queued" || status === "rendering" ? next[status] : next.other}
      </p>
    </div>
  );
}
