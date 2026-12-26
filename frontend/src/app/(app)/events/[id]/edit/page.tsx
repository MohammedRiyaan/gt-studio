import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { EventForm } from "@/components/events/event-form";
import { FormPlaceholder } from "@/components/events/form-placeholder";
import { requireAdmin } from "@/lib/account";
import { getEvent } from "@/lib/events";

export const metadata: Metadata = { title: "Edit event" };

export default function EditEventPage({ params }: PageProps<"/events/[id]/edit">) {
  return (
    <Suspense fallback={<FormPlaceholder />}>
      <EditEvent params={params} />
    </Suspense>
  );
}

async function EditEvent({ params }: Pick<PageProps<"/events/[id]/edit">, "params">) {
  await requireAdmin();
  const { id, name, day } = await getEvent((await params).id);
  return (
    <div className="edges">
      <BackLink href={`/events/${id}`}>{name}</BackLink>
      <h1 className="mb-6 title">Edit event</h1>
      <EventForm event={{ id, name, day }} />
    </div>
  );
}
