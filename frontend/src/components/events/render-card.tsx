"use client";

import {
  CircleCheck,
  Clapperboard,
  Clock,
  type LucideIcon,
  TriangleAlert,
  WifiOff,
} from "lucide-react";
import type { ComponentProps } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusLabel } from "@/components/ui/status-label";
import { QUALITY_NAMES, type RenderStatus } from "@/lib/render-rules";
import type { Laptop, Render } from "@/lib/renders";
import { RetryButton } from "./retry-button";
import { useLiveRender } from "./use-live-render";

const states: Record<
  RenderStatus,
  { tone: ComponentProps<typeof StatusLabel>["tone"]; icon: LucideIcon; label: string }
> = {
  queued: { tone: "neutral", icon: Clock, label: "Waiting" },
  rendering: { tone: "info", icon: Clapperboard, label: "Rendering" },
  done: { tone: "success", icon: CircleCheck, label: "Done" },
  failed: { tone: "danger", icon: TriangleAlert, label: "Failed" },
};

/** The state of the newest render of a video, which changes by itself, and the way to start one. */
export function RenderCard({
  videoId,
  startPage,
  hasMedia,
  canEdit,
  ...fromPage
}: {
  videoId: string;
  render?: Render;
  /** Missing for the demo account */
  laptop?: Laptop;
  startPage: string;
  hasMedia: boolean;
  canEdit: boolean;
}) {
  const { render, laptop, isActive, ask } = useLiveRender(videoId, fromPage, canEdit);
  if (!render && !canEdit) return null;
  const hasFailed = render?.status === "failed";

  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <h2 className="mb-3 heading">Render</h2>
      {/* aria-live: screen readers read out what has changed. */}
      <div aria-live="polite" className="space-y-3">
        {render ? (
          <RenderState render={render} />
        ) : (
          <p className="text-muted">{explain(hasMedia)}</p>
        )}
        {laptop && !laptop.isOnline ? (
          <LaptopOffline lastSeen={laptop.lastSeen} status={render?.status} />
        ) : (
          isActive && <p className="text-muted">{whatHappensNow(render?.status)}</p>
        )}
      </div>
      {canEdit && hasMedia && !isActive && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          {hasFailed && <RetryButton videoId={videoId} onDone={ask} />}
          <ButtonLink
            href={startPage}
            variant={hasFailed ? "secondary" : "primary"}
            icon={!hasFailed && <Clapperboard aria-hidden="true" />}
          >
            {hasFailed ? "Change quality or music" : "Start render"}
          </ButtonLink>
        </div>
      )}
    </Card>
  );
}

const explain = (hasMedia: boolean) =>
  hasMedia
    ? "Check what is used below, then start the render. The render laptop makes the video."
    : "First choose below what to show. Then the render laptop can make the video.";

const whatHappensNow = (status?: RenderStatus) =>
  status === "queued"
    ? "The render laptop begins as soon as it is free."
    : "The render laptop is making the video. You can close this page meanwhile.";

function RenderState({ render: { status, quality, startedAt, error } }: { render: Render }) {
  const { tone, icon, label } = states[status];
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <StatusLabel tone={tone} icon={icon}>
          {label}
        </StatusLabel>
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
