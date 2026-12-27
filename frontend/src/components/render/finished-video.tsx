"use client";

import { Clapperboard, CircleCheck, Eye } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { StatusLabel } from "@/components/ui/status-label";
import type { VideoType } from "@/lib/event-rules";
import { QUALITY_NAMES } from "@/lib/render-rules";
import type { Finished, Renders } from "@/lib/renders";
import type { Media } from "@/lib/videos";
import { ApproveButton } from "./approve-button";
import { DownloadButton } from "./download-button";
import { RenderReport } from "./render-report";
import { RepeatButton } from "./repeat-button";
import type { State } from "./use-live-render";
import { VideoPlayer } from "./video-player";
import { VideoStage } from "./video-stage";

/** The finished video: watch it, see what was used, approve it, and download it. */
export function FinishedVideo({
  video,
  media,
  finished,
  approvedBefore,
  isNewest,
  isFresh,
  startPage,
  canEdit,
  ask,
  onRepeated,
}: {
  video: { id: string; type: VideoType; title: string };
  media: Media[];
  finished: Finished;
  approvedBefore: Renders["approvedBefore"];
  /** False if a later render waits, runs or has failed */
  isNewest: boolean;
  /** It was finished while somebody looked at the page */
  isFresh: boolean;
  startPage: string;
  canEdit: boolean;
  /** Loads the newest state */
  ask: () => Promise<State | undefined>;
  /** The same, after "Make final video" */
  onRepeated: () => Promise<State | undefined>;
}) {
  const { id, quality, finishedAt, approvedAt, link, picture } = finished;
  const { hasOlder, musicCredit, counts } = finished;
  const isReel = video.type === "reel";
  const isPreview = quality === "preview";
  const hasMedia = media.some(({ isRemoved }) => !isRemoved);
  // Otherwise the main button of the page is in the render card above.
  const mainVariant = isNewest ? "primary" : "secondary";

  async function getLink() {
    const renders = (await ask())?.renders;
    return renders?.finished?.id === id ? renders.finished.link : undefined;
  }

  return (
    <section
      className={`mt-8 ${isReel ? "grid items-center gap-x-14 lg:grid-cols-[1.15fr_1fr]" : ""}`}
    >
      <h2 className={isNewest ? "sr-only" : "mb-4 heading lg:col-span-full"}>
        {isNewest ? "Finished video" : "Earlier video"}
      </h2>
      <VideoStage type={video.type} isApproved={Boolean(approvedAt)} isPreview={isPreview}>
        <div className={isFresh ? "is-developing" : ""}>
          <VideoPlayer
            key={id}
            renderId={id}
            link={link}
            picture={picture}
            type={video.type}
            label={video.title}
            getLink={getLink}
          />
        </div>
      </VideoStage>
      <div className={`mt-7 grid gap-x-14 gap-y-8 ${isReel ? "" : "lg:grid-cols-2"}`}>
        <div>
          <div aria-live="polite" className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {approvedAt ? (
                <StatusLabel tone="success" icon={CircleCheck}>
                  Approved
                </StatusLabel>
              ) : (
                <StatusLabel tone="warning" icon={Eye}>
                  Ready to check
                </StatusLabel>
              )}
              <p className="text-muted">
                {QUALITY_NAMES[quality]}, {finishedAt}
              </p>
            </div>
            {canEdit && (
              <p className="max-w-prose text-muted">{explain(isPreview, isNewest, approvedAt)}</p>
            )}
          </div>
          {canEdit && (
            <div className="mt-4 flex flex-col gap-3 empty:hidden sm:flex-row sm:flex-wrap">
              {approvedAt && (
                <DownloadButton videoId={video.id} renderId={id} variant={mainVariant}>
                  Download video
                </DownloadButton>
              )}
              {!approvedAt && !isPreview && (
                <ApproveButton
                  videoId={video.id}
                  renderId={id}
                  hasOlder={hasOlder}
                  variant={mainVariant}
                  onDone={ask}
                />
              )}
              {isPreview && isNewest && hasMedia && (
                <RepeatButton videoId={video.id} asFinal onDone={onRepeated} />
              )}
              {isNewest && hasMedia && (
                <ButtonLink
                  href={startPage}
                  variant="secondary"
                  icon={<Clapperboard aria-hidden="true" />}
                >
                  Start new render
                </ButtonLink>
              )}
            </div>
          )}
          {canEdit && approvedAt && musicCredit && (
            <div className="mt-6 max-w-prose text-sm">
              <p className="font-medium">When you post the video, add this line below it</p>
              <p className="mt-1 wrap-anywhere text-muted select-all">{musicCredit}</p>
            </div>
          )}
          {canEdit && approvedBefore && (
            <DownloadButton
              videoId={video.id}
              renderId={approvedBefore.id}
              variant="quiet"
              className="mt-2 -ml-4 text-left"
            >
              Download approved video of {approvedBefore.finishedAt}
            </DownloadButton>
          )}
        </div>
        {counts && (
          <RenderReport key={id} videoId={video.id} renderId={id} counts={counts} media={media} />
        )}
      </div>
    </section>
  );
}

function explain(isPreview: boolean, isNewest: boolean, approvedAt?: string) {
  if (approvedAt) return `You approved it on ${approvedAt}. It can be downloaded and shared.`;
  if (isPreview && !isNewest) return "This is a rough picture for checking.";
  const change = "To change something, remove or add files below and start a new render.";
  return isPreview
    ? `This is a rough picture for checking. If it is fine, make the final video, which you can approve and download. ${change}`
    : `Watch it to the end. If it is fine, approve it, and then you can download it. ${change}`;
}
