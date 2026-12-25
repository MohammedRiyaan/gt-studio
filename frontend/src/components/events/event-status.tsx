import { CircleDashed, Clapperboard } from "lucide-react";
import { StatusLabel } from "@/components/ui/status-label";
import type { Counts } from "@/lib/events";

/** Worked out from what is in the event, so nobody has to keep it up to date by hand. */
export function EventStatus({ counts }: { counts: Counts }) {
  const isEmpty = counts.photos + counts.clips + counts.videos === 0;
  return isEmpty ? (
    <StatusLabel tone="neutral" icon={CircleDashed}>
      New
    </StatusLabel>
  ) : (
    <StatusLabel tone="info" icon={Clapperboard}>
      In progress
    </StatusLabel>
  );
}
