import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { FormPlaceholder } from "@/components/events/form-placeholder";
import { TitleForm } from "@/components/events/title-form";
import { requireAdmin } from "@/lib/account";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Edit title" };

type Props = PageProps<"/events/[id]/videos/[videoId]/edit">;

export default function EditTitlePage({ params }: Props) {
  return (
    <Suspense fallback={<FormPlaceholder />}>
      <EditTitle params={params} />
    </Suspense>
  );
}

async function EditTitle({ params }: Pick<Props, "params">) {
  await requireAdmin();
  const { id, videoId } = await params;
  const { title } = await getVideo(id, videoId);
  const videoPage = `/events/${id}/videos/${videoId}`;
  return (
    <div className="edges">
      <BackLink href={videoPage}>{title}</BackLink>
      <h1 className="mb-6 title">Edit title</h1>
      <TitleForm videoId={videoId} title={title} videoPage={videoPage} />
    </div>
  );
}
