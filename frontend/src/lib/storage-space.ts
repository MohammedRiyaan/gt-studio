import "server-only";
import { cache } from "react";
import { measureStorage } from "./storage";
import { createClient } from "./supabase/server";
import { findUsed } from "./used-uploads";

// How full the storage is, for the admin. Backblaze stores 10 GB for free (docs/storage.md).

const GB = 1_000_000_000; // bytes
const FREE = 10 * GB;
const WARN_FROM = 8 * GB;

/**
 * Undefined if the storage doesn't answer. Then only the meter is missing, not the whole page.
 * ("cache" means: ask only once, even if several parts of a page call it.)
 */
export const getStorageSpace = cache(async () => {
  try {
    const { bytes, uploads } = await measureStorage();
    const isNearlyFull = bytes >= WARN_FROM;
    const used = isNearlyFull ? await findUsed(await createClient(), uploads) : [];
    return {
      used: formatSize(bytes),
      free: formatSize(FREE),
      percent: Math.min(100, (bytes / FREE) * 100),
      isNearlyFull,
      /** What the admin can delete early. Only looked up when it is needed. */
      canBeDeleted: {
        videos: used.map(({ id, title }) => ({ id, title })),
        size: formatSize(used.reduce((sum, one) => sum + one.bytes, 0)),
      },
    };
  } catch (error) {
    console.error("The storage can't be measured:", error);
  }
});

/** "366 MB" or "1.2 GB" */
const formatSize = (bytes: number) =>
  bytes < GB
    ? `${Math.round(bytes / 1_000_000)} MB`
    : `${(bytes / GB).toFixed(1).replace(".0", "")} GB`;
