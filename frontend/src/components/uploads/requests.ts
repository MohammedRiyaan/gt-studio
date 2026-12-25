import { Refused } from "./keep-trying";

// The two kinds of requests that an upload needs: questions to our own server, and files to the storage.

const LONGEST_SILENCE = 30_000; // milliseconds. A dead connection often gives no error, it just stops.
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
    const watch = () => {
      clearTimeout(timer);
      timer = setTimeout(stop, LONGEST_SILENCE);
    };
    request.upload.onprogress = ({ loaded }) => {
      watch();
      onProgress?.(loaded);
    };
    request.onloadend = () => {
      clearTimeout(timer);
      cancel?.removeEventListener("abort", stop);
      if (request.status === 200) resolve();
      // Status 0: no answer at all
      else reject(new Error(request.status === 0 ? LOST : "The storage didn't accept the file."));
    };
    request.open("PUT", link);
    if (type) request.setRequestHeader("Content-Type", type);
    watch();
    request.send(file);
    cancel?.addEventListener("abort", stop);
  });
}
