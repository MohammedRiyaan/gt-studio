import { ChevronRight, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { countsText } from "@/components/events/counts-text";
import { DeleteEvent } from "@/components/events/delete-event";
import { DeleteVideo } from "@/components/events/delete-video";
import { EventSky } from "@/components/events/event-sky";
import { EventStatus } from "@/components/events/event-status";
import { EventSpace, VideoSpace } from "@/components/events/storage-space";
import { VideoShape } from "@/components/events/video-shape";
import { ButtonLink } from "@/components/ui/button";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { getEvent, type Video, type VideoStage } from "@/lib/events";

export const metadata: Metadata = { title: "Event" };

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <Suspense
      fallback={
        <LoadingArea label="Loading the event">
          <Placeholder className="-mt-4 h-72 rounded-none md:-mt-6 md:h-80" />
          <div className="edges">
            <Placeholder className="mt-10 h-48" />
          </div>
        </LoadingArea>
      }
    >
      <EventDetails params={params} />
    </Suspense>
  );
}

async function EventDetails({ params }: Pick<PageProps<"/events/[id]">, "params">) {
  const { role } = await requireAccount();
  const { id, name, day, counts, videos, stage } = await getEvent((await params).id);
  const isAdmin = role === "admin";
  const media = countsText({ ...counts, videos: 0 });

  return (
    <>
      {/* The sky of the event, from edge to edge. It is the same one as in the list, only larger. */}
      <EventSky
        stage={stage}
        videos={videos}
        className="-mt-4 border-t border-line edges pt-5 pb-14 min-[900px]:min-h-80 md:-mt-6 md:pt-7 md:pb-9"
      >
        <div>
          <BackLink href="/events">Events</BackLink>
          <h1 className="mt-1 max-w-[13em] title wrap-anywhere">{name}</h1>
          <p className="mt-3 font-medium text-date">{formatDay(day)}</p>
          {media && <p className="text-muted">{media}</p>}
          <div className="mt-3">
            <EventStatus stage={stage} />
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
        </div>
      </EventSky>

      <section className="mt-10 edges">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id={LIST_ID} tabIndex={-1} className="heading outline-none">
            Videos
          </h2>
          {isAdmin && videos.length > 0 && (
            <Suspense fallback={<Placeholder className="h-5 w-36" />}>
              <EventSpace eventId={id} />
            </Suspense>
          )}
        </div>
        {videos.length === 0 ? (
          <p className="max-w-prose text-muted">
            No videos yet. Make a short reel from one clip, or a YouTube video from many photos and
            clips.
          </p>
        ) : (
          <VideoList eventId={id} videos={videos} isAdmin={isAdmin} />
        )}
        {isAdmin && (
          <ButtonLink
            href={`/events/${id}/videos/new`}
            icon={<Plus aria-hidden="true" />}
            className="mt-6 w-full sm:w-auto"
          >
            Create video
          </ButtonLink>
        )}
      </section>
    </>
  );
}

const STAGE_NAMES: Record<VideoStage, string> = {
  started: "",
  ready: ", ready to check",
  approved: ", approved",
};

const LIST_ID = "videos";

/** Photos and clips are added to a video, so each video has its own page for them. */
function VideoList({
  eventId,
  videos,
  isAdmin,
}: {
  eventId: string;
  videos: Video[];
  /** Also show how much storage each video takes up, and a button to delete it */
  isAdmin: boolean;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {videos.map((video) => (
        <li key={video.id}>
          <div className="relative -mx-2 flex items-center gap-3 rounded-control px-2 py-4 transition-colors hover:bg-hover active:bg-hover sm:gap-4">
            <VideoShape type={video.type} isLit={video.stage === "approved"} />
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-medium wrap-anywhere">
                {/* "after" stretches the link over the whole row. The button to delete lies above it. */}
                <Link
                  href={`/events/${eventId}/videos/${video.id}`}
                  className="outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-3 focus-visible:after:outline-mark"
                >
                  {video.title}
                </Link>
              </h3>
              <p className="text-sm text-muted">
                {VIDEO_TYPE_NAMES[video.type]}
                {STAGE_NAMES[video.stage]}
              </p>
            </div>
            {isAdmin && (
              <>
                <Suspense fallback={<Placeholder className="h-9 w-14" />}>
                  <VideoSpace eventId={eventId} videoId={video.id} />
                </Suspense>
                <DeleteVideo eventId={eventId} video={video} listId={LIST_ID} />
              </>
            )}
            <ChevronRight
              aria-hidden="true"
              className={`size-5 shrink-0 text-muted ${isAdmin ? "max-sm:hidden" : ""}`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
