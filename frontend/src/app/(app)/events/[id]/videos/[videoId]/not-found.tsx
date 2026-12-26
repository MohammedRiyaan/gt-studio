import { ButtonLink } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/page-states";

export default function VideoNotFound() {
  return (
    <div className="edges">
      <ErrorState
        title="This video doesn't exist"
        action={<ButtonLink href="/events">Go to Events</ButtonLink>}
      >
        It may have been deleted together with its event, or its address is incomplete.
      </ErrorState>
    </div>
  );
}
