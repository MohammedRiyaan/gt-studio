import {
  CircleCheck,
  CircleDashed,
  Clapperboard,
  Clock,
  Eye,
  type LucideIcon,
  TriangleAlert,
} from "lucide-react";
import type { ComponentProps } from "react";
import { StatusLabel } from "@/components/ui/status-label";
import type { ListedVideo } from "@/lib/events";

const states = {
  started: { tone: "neutral", icon: CircleDashed, label: "Not rendered yet" },
  queued: { tone: "neutral", icon: Clock, label: "Waiting" },
  rendering: { tone: "info", icon: Clapperboard, label: "Rendering" },
  failed: { tone: "danger", icon: TriangleAlert, label: "Failed" },
  ready: { tone: "warning", icon: Eye, label: "Ready to check" },
  approved: { tone: "success", icon: CircleCheck, label: "Approved" },
} satisfies Record<
  string,
  { tone: ComponentProps<typeof StatusLabel>["tone"]; icon: LucideIcon; label: string }
>;

/** What to say about a video in one word. An approved video stays approved while a new version is made. */
export const statusOf = ({ stage, render }: Pick<ListedVideo, "stage" | "render">) =>
  stage === "approved" ? stage : (render ?? stage);

export function VideoStatus({ status }: { status: keyof typeof states }) {
  const { tone, icon, label } = states[status];
  return (
    <StatusLabel tone={tone} icon={icon}>
      {label}
    </StatusLabel>
  );
}
