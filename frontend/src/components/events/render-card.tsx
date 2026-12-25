import { CircleCheck, Clapperboard, Clock, type LucideIcon, TriangleAlert } from "lucide-react";
import type { ComponentProps } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusLabel } from "@/components/ui/status-label";
import { formatTime } from "@/lib/dates";
import { QUALITY_NAMES, type RenderStatus } from "@/lib/render-rules";
import type { Render } from "@/lib/videos";

const states: Record<
  RenderStatus,
  { tone: ComponentProps<typeof StatusLabel>["tone"]; icon: LucideIcon; label: string }
> = {
  queued: { tone: "neutral", icon: Clock, label: "Waiting" },
  rendering: { tone: "info", icon: Clapperboard, label: "Rendering" },
  done: { tone: "success", icon: CircleCheck, label: "Done" },
  failed: { tone: "danger", icon: TriangleAlert, label: "Failed" },
};

/** The state of the newest render of a video, and the way to start one. */
export function RenderCard({
  render,
  startPage,
  hasMedia,
  canEdit,
}: {
  render?: Render;
  startPage: string;
  hasMedia: boolean;
  canEdit: boolean;
}) {
  if (!render && !canEdit) return null;
  const isActive = render?.status === "queued" || render?.status === "rendering";

  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <h2 className="mb-3 heading">Render</h2>
      {render ? <RenderState render={render} /> : <p className="text-muted">{explain(hasMedia)}</p>}
      {canEdit && hasMedia && !isActive && (
        <ButtonLink
          href={startPage}
          icon={<Clapperboard aria-hidden="true" />}
          className="mt-4 w-full sm:w-auto"
        >
          Start render
        </ButtonLink>
      )}
    </Card>
  );
}

const explain = (hasMedia: boolean) =>
  hasMedia
    ? "Check what is used below, then start the render. The render laptop makes the video."
    : "First choose below what to show. Then the render laptop can make the video.";

function RenderState({ render: { status, quality, startedAt } }: { render: Render }) {
  const { tone, icon, label } = states[status];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <StatusLabel tone={tone} icon={icon}>
        {label}
      </StatusLabel>
      <p className="text-muted">
        {QUALITY_NAMES[quality]}, {formatTime(startedAt)}
      </p>
    </div>
  );
}
