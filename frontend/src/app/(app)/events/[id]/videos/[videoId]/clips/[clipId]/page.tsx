import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { ClipForm } from "@/components/events/clip-form";
import { FormPlaceholder } from "@/components/events/form-placeholder";
import { requireAdmin } from "@/lib/account";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Edit clip" };

type Props = PageProps<"/events/[id]/videos/[videoId]/clips/[clipId]">;

export default function EditClipPage({ params }: Props) {
  return (
    <Suspense fallback={<FormPlaceholder />}>
      <EditClip params={params} />
    </Suspense>
  );
}

async function EditClip({ params }: Pick<Props, "params">) {
  await requireAdmin();
  const { id, videoId, clipId } = await params;
  const { title, media } = await getVideo(id, videoId);
  const clip = media.find((one) => one.id === clipId && one.kind === "clip");
  if (!clip) notFound();
  const videoPage = `/events/${id}/videos/${videoId}`;
  return (
    <div className="edges">
      <BackLink href={videoPage}>{title}</BackLink>
      <h1 className="title">Edit clip</h1>
      <p className="mt-2 mb-6 wrap-anywhere text-muted">{clip.name}</p>
      <ClipForm videoId={videoId} clip={clip} videoPage={videoPage} />
    </div>
  );
}
