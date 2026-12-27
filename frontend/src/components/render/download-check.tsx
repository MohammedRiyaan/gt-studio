import { Notice } from "@/components/ui/notice";
import { checkDownloads } from "@/lib/download-check";

/** Says before a render whether today's free downloads are enough for it. */
export async function DownloadCheck({ videoId }: { videoId: string }) {
  const check = await checkDownloads(videoId);
  return check && <Notice tone={check.tone}>{check.text}</Notice>;
}
