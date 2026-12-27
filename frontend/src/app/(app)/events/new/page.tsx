import type { Metadata } from "next";
import { Suspense } from "react";
import { EventForm } from "@/components/events/event-form";
import { FormPlaceholder } from "@/components/forms/form-placeholder";
import { BackLink } from "@/components/ui/back-link";
import { requireAdmin } from "@/lib/account";
import { todayInIndia } from "@/lib/dates";

export const metadata: Metadata = { title: "New event" };

export default function NewEventPage() {
  return (
    <div className="edges">
      <BackLink href="/events">Events</BackLink>
      <h1 className="mb-6 title">New event</h1>
      <Suspense fallback={<FormPlaceholder />}>
        <NewEvent />
      </Suspense>
    </div>
  );
}

async function NewEvent() {
  await requireAdmin();
  return <EventForm today={todayInIndia()} />;
}
