import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/events/back-link";
import { FormPlaceholder } from "@/components/events/form-placeholder";
import { VideoForm } from "@/components/events/video-form";
import { requireAdmin } from "@/lib/account";
import { getEvent } from "@/lib/events";

export const metadata: Metadata = { title: "Create video" };

export default function NewVideoPage({ params }: PageProps<"/events/[id]/videos/new">) {
  return (
    <Suspense fallback={<FormPlaceholder />}>
      <NewVideo params={params} />
    </Suspense>
  );
}

async function NewVideo({ params }: Pick<PageProps<"/events/[id]/videos/new">, "params">) {
  await requireAdmin();
  const { id, name, day } = await getEvent((await params).id);
  return (
    <div className="edges">
      <BackLink href={`/events/${id}`}>{name}</BackLink>
      <h1 className="mb-6 title">Create video</h1>
      <VideoForm event={{ id, name, day }} />
    </div>
  );
}
