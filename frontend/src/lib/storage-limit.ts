// Backblaze's free plan allows only a certain amount of downloads a day. After that it refuses to give out any file until
// midnight in London's winter time (GMT), which is 5:30 in the morning in India. See docs/storage.md.

export const LIMIT_REACHED =
  "Today's free downloads from the storage are used up. They start again at 5:30 in the morning.";

/** Thrown when the storage refuses a file for this reason. */
export class LimitReached extends Error {
  constructor() {
    super(LIMIT_REACHED);
  }
}
