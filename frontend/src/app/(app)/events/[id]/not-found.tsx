import { ButtonLink } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/page-states";

export default function EventNotFound() {
  return (
    <ErrorState
      title="This event doesn't exist"
      action={<ButtonLink href="/events">Go to Events</ButtonLink>}
    >
      It may have been deleted, or its address is incomplete.
    </ErrorState>
  );
}
