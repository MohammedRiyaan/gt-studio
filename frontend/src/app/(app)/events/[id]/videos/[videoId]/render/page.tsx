import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { FormPlaceholder } from "@/components/events/form-placeholder";
import { RenderForm } from "@/components/events/render-form";
import { requireAdmin } from "@/lib/account";
import { getVideo } from "@/lib/videos";

export const metadata: Metadata = { title: "Start render" };

type Props = PageProps<"/events/[id]/videos/[videoId]/render">;

export default function RenderPage({ params }: Props) {
  return (
    <Suspense fallback={<FormPlaceholder />}>
      <StartRender params={params} />
    </Suspense>
  );
}

async function StartRender({ params }: Pick<Props, "params">) {
  await requireAdmin();
  const { id, videoId } = await params;
  const { title } = await getVideo(id, videoId);
  const videoPage = `/events/${id}/videos/${videoId}`;
  return (
    <div className="edges">
      <BackLink href={videoPage}>{title}</BackLink>
      <h1 className="mb-6 title">Start render</h1>
      <RenderForm videoId={videoId} videoPage={videoPage} />
    </div>
  );
}
