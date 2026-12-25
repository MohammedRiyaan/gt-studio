// Uploads are deleted from the storage after 30 days (the rule is in scripts/setup-storage.mjs). Nobody tells the
// database about it, so the website looks at the age of a file. The render laptop does the same (services.py).

export const KEPT_DAYS = 30;

const HOUR = 60 * 60 * 1000; // milliseconds

/**
 * Uploads from before this moment are gone, or about to be. It is half a day early: the storage begins to count when a
 * file arrives, and the database a little later. So the website never shows a file that isn't there any more.
 */
export const oldestUpload = () => new Date(Date.now() - (KEPT_DAYS * 24 - 12) * HOUR).toISOString();

/** Also true if the admin deleted the file earlier, to make room (used-uploads.ts) */
export const isGone = (file: { created_at: string; status?: string }) =>
  file.status === "deleted" || Date.parse(file.created_at) < Date.parse(oldestUpload());
