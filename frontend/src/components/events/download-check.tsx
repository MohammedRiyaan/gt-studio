import { Notice } from "@/components/ui/notice";
import { checkDownloads } from "@/lib/download-check";
import { LIMIT_REACHED } from "@/lib/storage-limit";

/** Says before a render whether today's free downloads are enough for it. It only informs, because it is an estimate. */
export async function DownloadCheck({ videoId }: { videoId: string }) {
  const check = await checkDownloads(videoId);
  if (!check) return null;
  const { needed, today, free, state } = check;
  if (state === "reached") {
    return <Notice tone="error">{LIMIT_REACHED} A render would fail before that.</Notice>;
  }
  const usage = `This render downloads ${needed} of photos and clips.`;
  if (state === "never") {
    return (
      <Notice tone="warning">
        {usage} Only about {free} a day is free, so it will probably fail. Remove some clips first.
      </Notice>
    );
  }
  if (state === "tomorrow") {
    return (
      <Notice tone="warning">
        {usage} About {today} is already used or needed today, and only about {free} a day is free.
        It will probably fail today. The free downloads start again at 5:30 in the morning.
      </Notice>
    );
  }
  return (
    <Notice tone="info">
      {usage} {today && `About ${today} is already used or needed today. `}About {free} a day is
      free, and watching or downloading videos counts too.
    </Notice>
  );
}
