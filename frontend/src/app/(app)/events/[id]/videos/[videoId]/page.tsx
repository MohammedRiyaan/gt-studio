import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { VideoShape } from "@/components/events/video-shape";
import { PhotoSection } from "@/components/photos/photo-section";
import { Card } from "@/components/ui/card";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { requireAccount } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Video" };

type Props = PageProps<"/events/[id]/videos/[videoId]">;

export default function VideoPage({ params }: Props) {
  return (
    <div className="max-w-3xl">
      <Suspense
        fallback={
          <LoadingArea label="Loading the video">
            <Placeholder className="h-5 w-32" />
            <Placeholder className="mt-5 h-9 w-3/4" />
            <Placeholder className="mt-3 h-5 w-48" />
            <Placeholder className="mt-8 h-64 rounded-card" />
          </LoadingArea>
        }
      >
        <VideoDetails params={params} />
      </Suspense>
    </div>
  );
}

async function VideoDetails({ params }: Pick<Props, "params">) {
  const { role } = await requireAccount();
  const { id, videoId } = await params;
  const { type, title, event, photos } = await getVideo(id, videoId);

  return (
    <>
      <BackLink href={`/events/${id}`}>{event.name}</BackLink>
      <h1 className="title wrap-anywhere">{title}</h1>
      <p className="mt-3 flex items-center gap-3 text-muted">
        <VideoShape type={type} />
        {VIDEO_TYPE_NAMES[type]}, {formatDay(event.day)}
      </p>
      {type === "youtube" ? (
        <PhotoSection videoId={videoId} photos={photos} canAdd={role === "admin"} />
      ) : (
        // Clips are built on Day 13.
        <Card className="mt-6 px-4! sm:px-6!">
          <h2 className="mb-3 heading">Clip</h2>
          <p className="text-muted">
            A reel is made from one clip. Clips can&apos;t be added yet. That comes next.
          </p>
        </Card>
      )}
    </>
  );
}
