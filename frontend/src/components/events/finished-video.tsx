"use client";

import { Clapperboard, CircleCheck, Eye } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

/** The finished video: watch it, see what was used, approve it, and download it. */
export function FinishedVideo({
  video,
  media,
  finished,
  approvedBefore,
  isNewest,
  startPage,
  canEdit,
  ask,
}: {
  video: { id: string; type: VideoType; title: string };
  media: Media[];
  finished: Finished;
  approvedBefore: Renders["approvedBefore"];
  /** False if a later render waits, runs or has failed */
  isNewest: boolean;
  startPage: string;
  canEdit: boolean;
  /** Loads the newest state */
  ask: () => Promise<State | undefined>;
}) {
  const { id, quality, finishedAt, approvedAt, link, hasOlder, counts } = finished;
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
    <Card className="mt-6 px-4! sm:px-6!">
      <h2 className="mb-3 heading">{isNewest ? "Finished video" : "Earlier video"}</h2>
      <div className={isReel ? "flex flex-col gap-6 lg:flex-row" : "space-y-6"}>
        <div className={isReel ? "lg:w-64 lg:shrink-0" : ""}>
          <VideoPlayer
            key={id}
            link={link}
            type={video.type}
            label={video.title}
            getLink={getLink}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-6">
          <div>
            <div aria-live="polite" className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {approvedAt ? (
                  <StatusLabel tone="success" icon={CircleCheck}>
                    Approved
                  </StatusLabel>
                ) : (
                  <StatusLabel tone="info" icon={Eye}>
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
              <div
                className={`mt-4 flex flex-col gap-3 empty:hidden sm:flex-row ${isReel ? "lg:flex-col lg:items-start" : ""}`}
              >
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
                  <RepeatButton videoId={video.id} asFinal onDone={ask} />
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
            {canEdit && approvedBefore && (
              <DownloadButton
                videoId={video.id}
                renderId={approvedBefore.id}
                variant="quiet"
                className="mt-2 -ml-5 text-left"
              >
                Download approved video of {approvedBefore.finishedAt}
              </DownloadButton>
            )}
          </div>
          {counts && (
            <RenderReport key={id} videoId={video.id} renderId={id} counts={counts} media={media} />
          )}
        </div>
      </div>
    </Card>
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
