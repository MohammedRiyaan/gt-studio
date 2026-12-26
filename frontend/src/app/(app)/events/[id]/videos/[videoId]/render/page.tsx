import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { DownloadCheck } from "@/components/events/download-check";
import { FormPlaceholder } from "@/components/events/form-placeholder";
import { RenderForm } from "@/components/events/render-form";
import { Notice } from "@/components/ui/notice";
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
      {/* It asks the storage, which can take a second. The form doesn't wait for it. */}
      <div role="status" className="mb-6 max-w-xl empty:hidden">
        <Suspense fallback={<Notice tone="info">Checking today&apos;s free downloads...</Notice>}>
          <DownloadCheck videoId={videoId} />
        </Suspense>
      </div>
      <RenderForm videoId={videoId} videoPage={videoPage} />
    </div>
  );
}
