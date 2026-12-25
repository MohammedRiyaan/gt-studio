import "server-only";
import { cache } from "react";
import { formatSize, GB } from "./file-size";
import { measureStorage } from "./storage";

// How full the storage is, for the admin. Backblaze stores 10 GB for free (docs/storage.md).

const FREE = 10 * GB;
const WARN_FROM = 8 * GB;

/**
 * Undefined if the storage doesn't answer. Then only the sizes are missing, not the whole page.
 * ("cache" means: ask only once, even if several parts of a page call it.)
 */
export const readStorage = cache(async () => {
  try {
    return await measureStorage();
  } catch (error) {
    console.error("The storage can't be measured:", error);
  }
});

/** All files together, ready to show */
export async function getStorageSpace() {
  const storage = await readStorage();
  if (!storage) return;
  return {
    used: formatSize(storage.bytes),
    free: formatSize(FREE),
    percent: Math.min(100, (storage.bytes / FREE) * 100),
    isNearlyFull: storage.bytes >= WARN_FROM,
  };
}

/** What one event or one video takes up, ready to show: { size: "367 MB", share: "3.7%" } */
export async function getSpaceOf({ eventId, videoId }: { eventId: string; videoId?: string }) {
  const storage = await readStorage();
  if (!storage) return;
  const video = videoId ? storage.videos.get(videoId) : undefined;
  const bytes = videoId
    ? (video?.uploads ?? 0) + (video?.finished ?? 0)
    : (storage.events.get(eventId) ?? 0);
  return { size: formatSize(bytes), share: formatShare(bytes), free: formatSize(FREE) };
}

/** How much that is of the free storage */
function formatShare(bytes: number) {
  const percent = (bytes / FREE) * 100;
  if (percent > 0 && percent < 0.1) return "under 0.1%";
  return `${percent.toFixed(1).replace(".0", "")}%`;
}
