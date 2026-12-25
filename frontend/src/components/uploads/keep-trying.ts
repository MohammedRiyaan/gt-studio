/** Trying again won't help, for example because the login has expired. The message says what to do. */
export class Refused extends Error {}

// Seconds to wait before each new try. Together about a minute, plus the tries themselves.
const WAITS = [1, 2, 4, 8, 15, 30];

/** Repeats the work until it succeeds or is cancelled. Without internet it waits, for as long as that takes. */
export async function keepTrying<T>(work: () => Promise<T>, cancel?: AbortSignal): Promise<T> {
  for (const seconds of WAITS) {
    cancel?.throwIfAborted();
    try {
      return await work();
    } catch (error) {
      if (error instanceof Refused || cancel?.aborted) throw error;
    }
    await pause(cancel, (done) => setTimeout(done, seconds * 1000));
    if (!navigator.onLine) {
      await pause(cancel, (done) => addEventListener("online", done, { once: true }));
    }
  }
  cancel?.throwIfAborted();
  return work(); // The last try. If this fails too, its error goes to the caller.
}

/** Waits until "done" is called, or until the work is cancelled. */
const pause = (cancel: AbortSignal | undefined, start: (done: () => void) => void) =>
  new Promise<void>((resolve) => {
    cancel?.addEventListener("abort", () => resolve(), { once: true });
    start(resolve);
  });
