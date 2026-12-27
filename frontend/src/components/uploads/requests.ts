import { Refused } from "./keep-trying";

// The two kinds of requests that an upload needs: questions to our own server, and files to the storage.

const LONGEST_SILENCE = 30_000; // milliseconds. A dead connection often gives no error, it just stops.
// The browser says "all sent" when the end of a file is still waiting in the phone. On a slow network it takes long
// until that has arrived, and nothing more is heard until the storage answers.
const LONGEST_WAIT_FOR_ANSWER = 180_000;
const LOST = "The connection was lost.";

/** The file isn't in the storage, or its parts are gone. Only starting from the beginning can help. */
export class NotArrived extends Refused {}

/** Sends a question to our own server. */
export async function ask(
  method: string,
  address: string,
  body: object,
  cancel?: AbortSignal,
): Promise<Record<string, string>> {
  const tooLate = AbortSignal.timeout(LONGEST_SILENCE);
  let response;
  try {
    response = await fetch(address, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: cancel ? AbortSignal.any([cancel, tooLate]) : tooLate,
    });
  } catch {
    throw new Error(LOST);
  }
  // The connection can also break in the middle of the answer. Then there is nothing to go on with.
  const answer = await response.json().catch(() => undefined);
  if (response.ok && answer) return answer;
  const problem = answer?.problem ?? "The website didn't answer properly.";
  if (response.status === 409) throw new NotArrived(problem);
  throw response.ok || response.status >= 500 ? new Error(problem) : new Refused(problem);
}

/**
 * The storage only takes files from the website addresses on its list (docs/storage.md, step 2). For all others the
 * browser just says "no answer", as without internet. Our own server can find out which of the two it is.
 */
const isRefusedAddress = () =>
  ask("POST", "/api/upload-address", {}).then(
    ({ isAllowed }) => !isAllowed,
    () => false,
  );

/** Sends a file to the storage. XMLHttpRequest is old, but fetch() can't report how much has been sent. */
export function put(
  link: string,
  file: Blob,
  options: { type?: string; onProgress?: (bytes: number) => void; cancel?: AbortSignal },
) {
  const { type, onProgress, cancel } = options;
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    const stop = () => request.abort();
    let timer: ReturnType<typeof setTimeout>;
    let hasBegun = false;
    const watch = (longest = LONGEST_SILENCE) => {
      clearTimeout(timer);
      timer = setTimeout(stop, longest);
    };
    request.upload.onprogress = ({ loaded, total }) => {
      watch(loaded === total ? LONGEST_WAIT_FOR_ANSWER : LONGEST_SILENCE);
      hasBegun ||= loaded > 0;
      onProgress?.(loaded);
    };
    request.onloadend = async () => {
      clearTimeout(timer);
      cancel?.removeEventListener("abort", stop);
      if (request.status === 200) return resolve();
      if (request.status !== 0) return reject(new Error("The storage didn't accept the file."));
      // Status 0: no answer at all
      if (hasBegun || cancel?.aborted || !(await isRefusedAddress())) {
        return reject(new Error(LOST));
      }
      reject(
        new Refused(
          `The storage doesn't accept files from ${location.origin} yet. See docs/storage.md, step 2.`,
        ),
      );
    };
    request.open("PUT", link);
    if (type) request.setRequestHeader("Content-Type", type);
    watch();
    request.send(file);
    cancel?.addEventListener("abort", stop);
  });
}
