import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/ui/page-states";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <>
      <h1 className="mb-6 title">Events</h1>
      <Suspense
        fallback={
          <LoadingArea label="Loading events">
            <Placeholder className="h-48 max-w-2xl" />
          </LoadingArea>
        }
      >
        <EventList />
      </Suspense>
    </>
  );
}

async function EventList() {
  await requireAccount();
  return (
    <EmptyState title="No events yet">
      Each school event will be listed here, with its photos, clips and finished videos.
    </EmptyState>
  );
}
