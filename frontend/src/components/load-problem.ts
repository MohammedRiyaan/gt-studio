"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useSafeRefresh } from "./use-safe-refresh";

// What to do when a photo or clip from the storage can't be loaded. The browser only says that it didn't work, not why.

const SHORTEST_PAUSE = 60_000; // milliseconds
const LONGEST_WAIT = 10_000;

/**
 * The private links stop working after a while. If the page was open for that long, this gets new ones for everything
 * on it. Many pictures can fail at once, so it happens at most once a minute.
 */
export function useNewLinks() {
  const refresh = useSafeRefresh();
  const lastTime = useRef(0);
  return useCallback(() => {
    if (Date.now() - lastTime.current < SHORTEST_PAUSE) return;
    lastTime.current = Date.now();
    refresh();
  }, [refresh]);
}

/** The links still work if only the internet was gone. So whatever has failed tries again as soon as it is back. */
export function useRetryOnline(hasFailed: boolean, tryAgain: () => void) {
  const work = useEffectEvent(tryAgain);
  useEffect(() => {
    if (!hasFailed) return;
    const listener = () => work();
    addEventListener("online", listener);
    return () => removeEventListener("online", listener);
  }, [hasFailed]);
}

/**
 * Finds out why a photo or clip can't be shown: "explain" does it, and "message" is the answer. "otherwise" is the
 * message for a file that arrives but can't be shown.
 */
export function useLoadProblem(link: string, otherwise: string) {
  // One message for each link that failed, so a new link gets a new chance.
  const [messages, setMessages] = useState<Record<string, string | undefined>>({});

  async function explain() {
    const message = (await findReason()) ?? otherwise;
    setMessages((old) => ({ ...old, [link]: message }));
  }
  useRetryOnline(messages[link] !== undefined, () => setMessages({}));
  return { message: messages[link], explain };
}

/** Our own server can ask the storage. Undefined if both of them work. */
async function findReason(): Promise<string | undefined> {
  try {
    const signal = AbortSignal.timeout(LONGEST_WAIT); // A dead connection often gives no error, it just stops.
    const answer = await fetch("/api/downloads", { cache: "no-store", signal });
    return (await answer.json()).problem;
  } catch {
    return "No connection. Check your internet, then try again.";
  }
}
