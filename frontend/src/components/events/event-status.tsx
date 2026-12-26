import { CircleCheck, CircleDashed, Clapperboard, Eye, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { StatusLabel } from "@/components/ui/status-label";
import type { EventStage } from "@/lib/events";

const stages: Record<
  EventStage,
  { tone: ComponentProps<typeof StatusLabel>["tone"]; icon: LucideIcon; label: string }
> = {
  new: { tone: "neutral", icon: CircleDashed, label: "New" },
  started: { tone: "info", icon: Clapperboard, label: "In progress" },
  ready: { tone: "warning", icon: Eye, label: "Ready to check" },
  approved: { tone: "success", icon: CircleCheck, label: "Approved" },
};

/** Worked out from what is in the event (lib/events.ts), so nobody has to keep it up to date by hand. */
export function EventStatus({ stage }: { stage: EventStage }) {
  const { tone, icon, label } = stages[stage];
  return (
    <StatusLabel tone={tone} icon={icon}>
      {label}
    </StatusLabel>
  );
}
