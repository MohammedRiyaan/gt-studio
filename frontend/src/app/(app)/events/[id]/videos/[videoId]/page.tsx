import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { DeleteVideo } from "@/components/events/delete-video";
import { RenderCards } from "@/components/events/render-cards";
import { VideoShape } from "@/components/events/video-shape";
import { ButtonLink } from "@/components/ui/button";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import { MediaSection } from "@/components/uploads/media-section";
import { withAccount } from "@/lib/account";
import { formatDay } from "@/lib/dates";
import { isId, VIDEO_TYPE_NAMES } from "@/lib/event-rules";
import { getLaptop, getRenders } from "@/lib/renders";
import { createClient } from "@/lib/supabase/server";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Video" };

type Props = PageProps<"/events/[id]/videos/[videoId]">;

export default function VideoPage({ params }: Props) {
  return (
    <div className="edges">
      <Suspense
        fallback={
          <LoadingArea label="Loading the video">
            <Placeholder className="h-5 w-32" />
            <Placeholder className="mt-5 h-9 w-3/4" />
            <Placeholder className="mt-3 h-5 w-48" />
            <Placeholder className="mt-8 h-96" />
          </LoadingArea>
        }
      >
        <VideoDetails params={params} />
      </Suspense>
    </div>
  );
}

/** Everything the page shows, asked for at the same time */
async function readVideo(id: string, videoId: string) {
  if (!isId(id) || !isId(videoId)) notFound();
  const supabase = await createClient();
  return Promise.all([getVideo(id, videoId), getRenders(supabase, videoId), getLaptop(supabase)]);
}

async function VideoDetails({ params }: Pick<Props, "params">) {
  const { id, videoId } = await params;
  const { role, data } = await withAccount(readVideo(id, videoId));
  const canEdit = role === "admin";
  const [{ type, title, event, media, gone }, renders, laptop] = data;
  const page = `/events/${id}/videos/${videoId}`;

  const { finished, approvedBefore } = renders;
  const isApproved = Boolean(finished?.approvedAt || approvedBefore);
  const stage = isApproved ? "approved" : finished ? "ready" : "started";

  return (
    <>
      <BackLink href={`/events/${id}`}>{event.name}</BackLink>
      <h1 className="mt-1 max-w-[16em] title wrap-anywhere">{title}</h1>
      <p className="mt-3 flex items-center gap-3 text-muted">
        <VideoShape type={type} isLit={Boolean(renders.finished?.approvedAt)} className="" />
        {VIDEO_TYPE_NAMES[type]}, {formatDay(event.day)}
      </p>
      {canEdit && (
        <div className="mt-2 -ml-5 flex flex-wrap">
          <ButtonLink variant="quiet" href={`${page}/edit`} icon={<Pencil aria-hidden="true" />}>
            Edit title
          </ButtonLink>
          <DeleteVideo eventId={id} video={{ id: videoId, type, title, stage }} />
        </div>
      )}
      <RenderCards
        video={{ id: videoId, type, title }}
        media={media}
        renders={renders}
        laptop={canEdit ? laptop : undefined}
        startPage={`${page}/render`}
        canEdit={canEdit}
      />
      <MediaSection
        video={{ id: videoId, type, page }}
        media={media}
        gone={gone}
        canEdit={canEdit}
      />
    </>
  );
}
