import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { countsText } from "@/components/events/counts-text";
import { EventStatus } from "@/components/events/event-status";
import { StorageMeter, StorageWarning } from "@/components/events/storage-space";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/page-states";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { getEvents } from "@/lib/events";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 title">Events</h1>
      <Suspense>
        <ForAdmin>
          <StorageWarning />
        </ForAdmin>
      </Suspense>
      <Suspense
        fallback={
          <LoadingArea label="Loading events">
            <Placeholder className="mb-6 h-12 sm:w-40" />
            <Placeholder className="h-72 rounded-card" />
          </LoadingArea>
        }
      >
        <EventList />
      </Suspense>
      <Suspense>
        <ForAdmin>
          <StorageMeter />
        </ForAdmin>
      </Suspense>
    </div>
  );
}

/** Shows its content only to the admin. For everybody else, the parts in it don't even start. */
async function ForAdmin({ children }: { children: ReactNode }) {
  const { role } = await requireAccount();
  return role === "admin" && children;
}

async function EventList() {
  const { role } = await requireAccount();
  const events = await getEvents();
  const newEvent = role === "admin" && (
    <ButtonLink href="/events/new" icon={<Plus aria-hidden="true" />} className="w-full sm:w-auto">
      New event
    </ButtonLink>
  );

  if (events.length === 0) {
    return (
      <EmptyState title="No events yet" action={newEvent}>
        Create an event for each school occasion, such as Sports Day. Its photos, clips and videos
        are then kept together here.
      </EmptyState>
    );
  }
  return (
    <>
      {newEvent && <div className="mb-6">{newEvent}</div>}
      <Card className="overflow-clip p-0!">
        <ul className="divide-y divide-line">
          {events.map(({ id, name, day, counts }) => (
            <li key={id}>
              <Link
                href={`/events/${id}`}
                className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-canvas focus-visible:-outline-offset-4 active:bg-canvas sm:px-6"
              >
                <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h2 className="font-semibold wrap-anywhere">{name}</h2>
                    <p className="mt-1 text-muted">{formatDay(day)}</p>
                    <p className="text-sm text-muted">
                      {countsText(counts) || "No photos, clips or videos yet"}
                    </p>
                  </div>
                  <EventStatus counts={counts} />
                </div>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
