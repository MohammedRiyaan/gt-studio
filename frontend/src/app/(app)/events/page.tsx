import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { type CSSProperties, type ReactNode, Suspense } from "react";
import { countsText } from "@/components/events/counts-text";
import { EventSky, VideoFrames } from "@/components/events/event-sky";
import { EventStatus } from "@/components/events/event-status";
import { RisingList } from "@/components/events/rising-list";
import { DownloadMeter, StorageMeter, StorageWarning } from "@/components/events/storage-space";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/page-states";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount, withAccount } from "@/lib/account";
import { formatDay, splitDay } from "@/lib/dates";
import { getEvents, type Overview } from "@/lib/events";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 edges pb-6 md:pb-9">
        <h1 className="title">Events</h1>
        <Suspense>
          <ForAdmin>
            <ButtonLink
              href="/events/new"
              icon={<Plus aria-hidden="true" />}
              className="w-full sm:w-auto"
            >
              New event
            </ButtonLink>
          </ForAdmin>
        </Suspense>
      </div>
      <Suspense>
        <ForAdmin>
          <StorageWarning />
        </ForAdmin>
      </Suspense>
      <Suspense
        fallback={
          <LoadingArea label="Loading events">
            <Placeholder className="mb-0.5 h-37 rounded-none" />
            <Placeholder className="mb-0.5 h-37 rounded-none" />
            <Placeholder className="h-37 rounded-none" />
          </LoadingArea>
        }
      >
        <EventList />
      </Suspense>
      <Suspense>
        <ForAdmin>
          {/* Beside each other from 768 px, below each other on a phone */}
          <div className="mt-7 edges">
            <div className="grid max-w-5xl gap-x-14 gap-y-9 md:grid-cols-2">
              <Suspense fallback={<Placeholder className="h-32" />}>
                <StorageMeter />
              </Suspense>
              <Suspense fallback={<Placeholder className="h-32" />}>
                <DownloadMeter />
              </Suspense>
            </div>
          </div>
        </ForAdmin>
      </Suspense>
    </>
  );
}

/** Shows its content only to the admin. For everybody else, the parts in it don't even start. */
async function ForAdmin({ children }: { children: ReactNode }) {
  const { role } = await requireAccount();
  return role === "admin" && children;
}

async function EventList() {
  const { data: events } = await withAccount(getEvents());
  if (events.length === 0) {
    return (
      <div className="edges">
        <EmptyState title="No events yet">
          Create an event for each school occasion, such as Sports Day. Its photos, clips and videos
          are then kept together here.
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      <RisingList>
        {events.map((event, i) => (
          <li key={event.id} style={{ "--i": Math.min(i, 10) } as CSSProperties}>
            <EventBand event={event} />
          </li>
        ))}
      </RisingList>
      <Legend />
    </>
  );
}

function EventBand({ event }: { event: Overview }) {
  const { id, name, day, counts, videos, stage } = event;
  const [date, month] = splitDay(day);
  return (
    <Link href={`/events/${id}`} className="band-link">
      <EventSky
        stage={stage}
        videos={videos}
        // From 900 px wide: date, name, frames, status. The name takes what it needs, and the frames get the rest.
        className="grid min-h-37 content-center gap-1 edges py-5 min-[900px]:grid-cols-[7.5rem_fit-content(36rem)_minmax(9.25rem,1fr)_auto] min-[900px]:items-center min-[900px]:gap-6 xl:grid-cols-[9.5rem_fit-content(36rem)_minmax(12.5rem,1fr)_auto]"
      >
        {/* Phones have one line for the date. Bigger screens show the day large, like in a calendar. */}
        <p className="font-medium text-date min-[900px]:hidden">{formatDay(day)}</p>
        <p className="hidden font-medium text-date min-[900px]:block">
          <span className="block font-serif text-[3.5rem]/none font-normal tracking-tight text-ink">
            {date}
          </span>{" "}
          {month}
        </p>
        <div className="min-w-0 max-[899px]:max-w-96">
          <h2 className="font-serif text-[1.625rem]/[1.15] font-medium tracking-tight text-balance wrap-anywhere xl:text-[2rem]/[1.12]">
            {name}
          </h2>
          <p className="mt-1.5 max-w-72 text-muted min-[900px]:max-w-none">
            {countsText(counts) || "No photos, clips or videos yet"}
          </p>
        </div>
        <div className="mt-1 min-[900px]:col-start-4 min-[900px]:mt-0 min-[900px]:w-40">
          <EventStatus stage={stage} />
        </div>
      </EventSky>
    </Link>
  );
}

/** Explains the frames. Screen readers don't need it, because they hear the status. */
function Legend() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-wrap gap-x-7 gap-y-2 edges py-4 text-sm text-muted"
    >
      {(["approved", "started"] as const).map((stage) => (
        <span key={stage} className="flex items-end gap-2.5">
          <VideoFrames
            videos={[
              { type: "reel", stage },
              { type: "youtube", stage },
            ]}
          />
          {stage === "approved" ? "Approved reel and YouTube video" : "Not approved yet"}
        </span>
      ))}
    </div>
  );
}
