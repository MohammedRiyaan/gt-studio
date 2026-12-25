import { ChevronRight, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { countsText } from "@/components/events/counts-text";
import { DeleteEvent } from "@/components/events/delete-event";
import { EventStatus } from "@/components/events/event-status";
import { EventSpace, VideoSpace } from "@/components/events/storage-space";
import { VideoShape } from "@/components/events/video-shape";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { getEvent, type Video } from "@/lib/events";

export const metadata: Metadata = { title: "Event" };

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <div className="max-w-3xl">
      <BackLink href="/events">Events</BackLink>
      <Suspense
        fallback={
          <LoadingArea label="Loading the event">
            <Placeholder className="h-9 w-3/4" />
            <Placeholder className="mt-3 h-5 w-32" />
            <Placeholder className="mt-10 h-48 rounded-card" />
          </LoadingArea>
        }
      >
        <EventDetails params={params} />
      </Suspense>
    </div>
  );
}

async function EventDetails({ params }: Pick<PageProps<"/events/[id]">, "params">) {
  const { role } = await requireAccount();
  const { id, name, day, counts, videos } = await getEvent((await params).id);
  const isAdmin = role === "admin";
  const media = countsText({ ...counts, videos: 0 });

  return (
    <>
      <h1 className="title wrap-anywhere">{name}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-muted">{media ? `${formatDay(day)}, ${media}` : formatDay(day)}</p>
        <EventStatus counts={counts} />
      </div>
      {isAdmin && (
        <div className="mt-3 -ml-5 flex flex-wrap">
          <ButtonLink
            variant="quiet"
            href={`/events/${id}/edit`}
            icon={<Pencil aria-hidden="true" />}
          >
            Edit event
          </ButtonLink>
          <DeleteEvent event={{ id, name, day }} counts={counts} />
        </div>
      )}

      <Section
        title="Videos"
        detail={
          isAdmin &&
          videos.length > 0 && (
            <Suspense fallback={<Placeholder className="h-5 w-36" />}>
              <EventSpace eventId={id} />
            </Suspense>
          )
        }
      >
        {videos.length === 0 ? (
          <p className="text-muted">
            No videos yet. Make a short reel from one clip, or a YouTube video from many photos and
            clips.
          </p>
        ) : (
          <VideoList eventId={id} videos={videos} withSpace={isAdmin} />
        )}
        {isAdmin && (
          <ButtonLink
            href={`/events/${id}/videos/new`}
            icon={<Plus aria-hidden="true" />}
            className="mt-5 w-full sm:w-auto"
          >
            Create video
          </ButtonLink>
        )}
      </Section>
    </>
  );
}

function Section({
  title,
  detail,
  children,
}: {
  title: string;
  detail: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="heading">{title}</h2>
        {detail}
      </div>
      {children}
    </Card>
  );
}

/** Photos and clips are added to a video, so each video has its own page for them. */
function VideoList({
  eventId,
  videos,
  withSpace,
}: {
  eventId: string;
  videos: Video[];
  /** Also show how much storage each video takes up */
  withSpace: boolean;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {videos.map(({ id, type, title }) => (
        <li key={id}>
          <Link
            href={`/events/${eventId}/videos/${id}`}
            className="-mx-2 flex items-center gap-4 rounded-control px-2 py-3 transition-colors hover:bg-canvas active:bg-canvas"
          >
            <VideoShape type={type} />
            <div className="min-w-0 flex-1">
              <h3 className="font-medium wrap-anywhere">{title}</h3>
              <p className="text-sm text-muted">{VIDEO_TYPE_NAMES[type]}</p>
            </div>
            {withSpace && (
              <Suspense fallback={<Placeholder className="h-9 w-14" />}>
                <VideoSpace eventId={eventId} videoId={id} />
              </Suspense>
            )}
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
