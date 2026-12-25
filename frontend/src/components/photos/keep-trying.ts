/** Trying again won't help, for example because the login has expired. The message says what to do. */
export class Refused extends Error {}

// Seconds to wait before each new try. Together about a minute, plus the tries themselves.
const WAITS = [1, 2, 4, 8, 15, 30];

/** Repeats the work until it succeeds. Without internet it waits, for as long as that takes. */
export async function keepTrying<T>(work: () => Promise<T>): Promise<T> {
  for (const seconds of WAITS) {
    try {
      return await work();
    } catch (error) {
      if (error instanceof Refused) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    await internetIsBack();
  }
  return work(); // The last try. If this fails too, its error goes to the caller.
}

function internetIsBack() {
  if (navigator.onLine) return;
  return new Promise((resolve) => addEventListener("online", resolve, { once: true }));
}
