import "server-only";
import { formatSize, GB } from "./file-size";
import { measureStorage } from "./storage";

// How full the storage is, for the admin. Backblaze stores 10 GB for free (docs/storage.md).

const FREE = 10 * GB;
const WARN_FROM = 8 * GB;

// Measuring means listing every file, which takes about a second. So the answer is remembered for a minute, and shared
// by all pages. "globalThis" is the one place that all parts of the website have in common.
const REMEMBER = 60_000; // milliseconds
type Measured = Promise<Awaited<ReturnType<typeof measureStorage>> | undefined>;
const memory = globalThis as { storage?: { measured: Measured; until: number } };

/** Undefined if the storage doesn't answer. Then only the sizes are missing, not the whole page. */
export function readStorage(): Measured {
  if (memory.storage && Date.now() < memory.storage.until) return memory.storage.measured;
  const measured = measureStorage().catch((error) => {
    console.error("The storage can't be measured:", error);
    forgetStorage();
    return undefined;
  });
  memory.storage = { measured, until: Date.now() + REMEMBER };
  return measured;
}

/** After files were added or deleted, so the next page shows the new sizes. */
export const forgetStorage = () => void delete memory.storage;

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

/** What one event or one video takes up, ready to show: { size: "367 MB", share: "3.7%", free: "10 GB" } */
export async function getSpaceOf({ eventId, videoId }: { eventId: string; videoId?: string }) {
  const storage = await readStorage();
  if (!storage) return;
  const video = videoId ? storage.videos.get(videoId) : undefined;
  const bytes = videoId
    ? (video?.uploads ?? 0) + (video?.finished ?? 0)
    : (storage.events.get(eventId) ?? 0);
  return { size: formatSize(bytes), share: formatShare(bytes), free: formatSize(FREE) };
}

/** How much that is of the free storage. Undefined if it is next to nothing. */
function formatShare(bytes: number) {
  const percent = (bytes / FREE) * 100;
  if (percent < 0.1) return;
  return `${percent.toFixed(1).replace(".0", "")}%`;
}
