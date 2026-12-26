import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { FreeUp } from "@/components/events/free-up";
import { NO_ANSWER } from "@/components/events/storage-space";
import { VideoShape } from "@/components/events/video-shape";
import { Card } from "@/components/ui/card";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAdmin } from "@/lib/account";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { getStorageSpace } from "@/lib/storage-space";
import { KEPT_DAYS } from "@/lib/upload-age";
import { getUploads, type NeededVideo } from "@/lib/used-uploads";

export const metadata: Metadata = { title: "Free up space" };

export default function FreeUpPage() {
  return (
    <div className="edges">
      <div className="max-w-3xl">
        <BackLink href="/events">Events</BackLink>
        <h1 className="title">Free up space</h1>
        <Suspense
          fallback={
            <LoadingArea label="Loading the files">
              <Placeholder className="mt-3 h-5 w-48" />
              <Placeholder className="mt-6 h-64 rounded-card" />
            </LoadingArea>
          }
        >
          <Uploads />
        </Suspense>
      </div>
    </div>
  );
}

async function Uploads() {
  await requireAdmin();
  const [space, uploads] = await Promise.all([getStorageSpace(), getUploads()]);
  if (!space || !uploads) return <p className="mt-3 text-muted">{NO_ANSWER}</p>;
  const { used, needed } = uploads;

  return (
    <>
      <p className="mt-3 text-muted tabular-nums">
        {space.used} of {space.free} used
      </p>
      <Card className="mt-6 px-4! sm:px-6!">
        <h2 className="heading">Can be deleted now</h2>
        {used.length > 0 ? (
          <FreeUp videos={used} />
        ) : (
          <p className="mt-2 text-muted">
            Nothing right now. The photos and clips of a video appear here after you approve it.
          </p>
        )}
      </Card>
      {needed.length > 0 && (
        <Card className="mt-6 px-4! sm:px-6!">
          <h2 className="heading">Still needed</h2>
          <p className="mt-2 mb-4 text-muted">
            These videos aren&apos;t finished, so their photos and clips stay until {KEPT_DAYS} days
            after the upload. To delete them earlier, approve the video or delete its event.
          </p>
          <NeededList videos={needed} />
        </Card>
      )}
    </>
  );
}

function NeededList({ videos }: { videos: NeededVideo[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {videos.map(({ id, type, title, eventId, eventName, size, reason }) => (
        <li key={id}>
          <Link
            href={`/events/${eventId}/videos/${id}`}
            className="-mx-2 flex items-center gap-4 rounded-control px-2 py-3 transition-colors hover:bg-hover active:bg-hover"
          >
            <VideoShape type={type} />
            <div className="min-w-0 flex-1">
              <h3 className="font-medium wrap-anywhere">{title}</h3>
              <p className="text-sm wrap-anywhere text-muted">
                {VIDEO_TYPE_NAMES[type]}, {eventName}
              </p>
              <p className="text-sm">{reason}</p>
            </div>
            <p className="text-sm font-medium whitespace-nowrap tabular-nums">{size}</p>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
