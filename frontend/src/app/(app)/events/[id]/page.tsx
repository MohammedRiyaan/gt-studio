import { ChevronRight, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { countsText } from "@/components/events/counts-text";
import { DeleteEvent } from "@/components/events/delete-event";
import { EventSky } from "@/components/events/event-sky";
import { EventStatus } from "@/components/events/event-status";
import { EventSpace, VideoSpace } from "@/components/events/storage-space";
import { BackLink } from "@/components/ui/back-link";
import { ButtonLink } from "@/components/ui/button";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { DeleteVideo } from "@/components/videos/delete-video";
import { VideoPicture } from "@/components/videos/video-picture";
import { statusOf, VideoStatus } from "@/components/videos/video-status";
import { withAccount } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { getEvent, type ListedVideo } from "@/lib/events";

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
  const { role, data } = await withAccount(getEvent((await params).id));
  const { id, name, day, counts, videos, stage } = data;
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
            <div className="mt-3 -ml-4 flex flex-wrap">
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
            No videos yet. Make a short reel from a few clips, or a YouTube video from many photos
            and clips.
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

const LIST_ID = "videos";

/** Photos and clips are added to a video, so each video has its own page for them. */
function VideoList({
  eventId,
  videos,
  isAdmin,
}: {
  eventId: string;
  videos: ListedVideo[];
  /** Also show how much storage each video takes up, and a button to delete it */
  isAdmin: boolean;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {videos.map((video) => (
        // A video that was just deleted goes away at once, before the page has read the list again.
        <li key={video.id} className="has-data-deleted:hidden">
          {/* "max-[18rem]": with very large text on a phone, the button to delete goes below the text. */}
          <div className="relative -mx-2 flex items-center gap-3 rounded-control px-2 py-4 transition-colors hover:bg-hover active:bg-hover max-[18rem]:flex-col max-[18rem]:items-start sm:gap-5">
            <VideoPicture
              type={video.type}
              src={video.picture}
              isLit={video.stage === "approved"}
            />
            <div className="grid min-w-0 flex-1 items-center gap-x-6 gap-y-2.5 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <h3 className="text-lg/snug font-medium text-balance wrap-anywhere">
                  {/* "after" stretches the link over the whole row. The button to delete lies above it. */}
                  <Link
                    href={`/events/${eventId}/videos/${video.id}`}
                    className="outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-3 focus-visible:after:outline-mark"
                  >
                    {video.title}
                  </Link>
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <p className="text-sm text-muted">{VIDEO_TYPE_NAMES[video.type]}</p>
                  <VideoStatus status={statusOf(video)} />
                </div>
                {(video.type === "youtube" ? video.photos + video.clips > 0 : video.clips > 1) && (
                  <p className="mt-1.5 text-sm text-muted">
                    {countsText({ photos: video.photos, clips: video.clips, videos: 0 })}
                  </p>
                )}
              </div>
              {/* Phones have one line for the details. From 1024 px wide they are columns with a name. */}
              <dl className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums lg:grid lg:grid-cols-[4.75rem_6.5rem_4.75rem_5.5rem] lg:items-start">
                {/* So nobody takes these for the details of the finished video */}
                {video.isUpload && (
                  <div className="basis-full lg:hidden">
                    <dt className="text-muted">
                      {video.clips > 1 ? "Uploaded clips, together" : "Uploaded clip"}
                    </dt>
                    <dd className="sr-only">Not the finished video</dd>
                  </div>
                )}
                <Detail name={lengthName(video)} className="lg:col-start-1">
                  {video.length}
                </Detail>
                <Detail name="Resolution" className="lg:col-start-2">
                  {video.resolution}
                </Detail>
                <Detail name={sizeName(video)} className="lg:col-start-3">
                  {video.size}
                </Detail>
                {isAdmin && (
                  <div className="max-lg:flex max-lg:basis-full max-lg:gap-1.5 lg:col-start-4">
                    <dt className="text-muted">Storage</dt>
                    <dd>
                      <Suspense fallback={<Placeholder className="h-5 w-14" />}>
                        <VideoSpace eventId={eventId} videoId={video.id} />
                      </Suspense>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            {isAdmin && <DeleteVideo eventId={eventId} video={video} listId={LIST_ID} />}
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

/** "Total" for the clips of a reel together, before there is a finished video */
const lengthName = ({ isUpload, clips }: ListedVideo) =>
  !isUpload ? "Length" : clips > 1 ? "Total length" : "Clip length";
const sizeName = ({ isUpload, clips }: ListedVideo) =>
  !isUpload ? "Video size" : clips > 1 ? "Total size" : "Clip size";

/** One detail of a video, in its own column on a wide screen. Nothing if it isn't known yet. */
function Detail({
  name,
  className,
  children,
}: {
  name: string;
  className: string;
  children?: string;
}) {
  if (!children) return null;
  return (
    <div className={className}>
      <dt className="text-muted max-lg:sr-only">{name}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
