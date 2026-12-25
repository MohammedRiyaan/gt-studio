const MB = 1_000_000; // bytes, counted like Backblaze does
export const GB = 1000 * MB;

/** "0.4 MB", "366 MB" or "1.2 GB" */
export function formatSize(bytes: number) {
  if (bytes >= 999.5 * MB) return `${(bytes / GB).toFixed(1).replace(".0", "")} GB`;
  const megabytes = bytes / MB;
  if (megabytes >= 9.95) return `${Math.round(megabytes)} MB`;
  // A small file is still something, so it never says 0.
  return `${bytes === 0 ? 0 : Math.max(0.1, megabytes).toFixed(1).replace(".0", "")} MB`;
}
