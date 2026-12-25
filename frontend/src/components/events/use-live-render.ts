"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Laptop, Renders } from "@/lib/renders";

const ASK_EVERY = 30_000; // milliseconds

/** "laptop" is missing for the demo account, which can't see it. */
export type State = { renders: Renders; laptop?: Laptop };

/**
 * Keeps the state of a video's renders up to date while the page is open. "fromPage" is what the server put into the page.
 * While a render waits or runs, Supabase tells us about each change right away. Besides that, we ask every 30 seconds:
 * that shows when the render laptop goes offline, and still works if a network blocks the open connection.
 */
export function useLiveRender(videoId: string, fromPage: State, isOn: boolean) {
  const [state, setState] = useState(fromPage);
  // The page was loaded again, for example after "Start render": what it says is newer.
  const [seen, setSeen] = useState(fromPage);
  if (seen.renders !== fromPage.renders || seen.laptop !== fromPage.laptop) {
    setSeen(fromPage);
    setState(fromPage);
  }

  const lastQuestion = useRef(0);
  /** Loads the newest state, and also gives it back. Undefined if that didn't work. */
  const ask = useCallback(async () => {
    const question = ++lastQuestion.current;
    try {
      const answer = await fetch(`/api/videos/${videoId}/render`, { cache: "no-store" });
      if (!answer.ok) return;
      const newState: State = await answer.json();
      // A slow answer must not replace a newer one.
      if (question === lastQuestion.current) setState(newState);
      return newState;
    } catch {
      // No internet right now. The next question comes soon.
    }
  }, [videoId]);

  useEffect(() => {
    if (!isOn) return;
    const askIfVisible = () => {
      if (document.visibilityState === "visible") ask();
    };
    const timer = setInterval(askIfVisible, ASK_EVERY);
    // Phones pause a page in the background, so ask as soon as somebody looks at it again.
    document.addEventListener("visibilitychange", askIfVisible);
    window.addEventListener("online", askIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", askIfVisible);
      window.removeEventListener("online", askIfVisible);
    };
  }, [isOn, ask]);

  const status = state.renders.newest?.status;
  const isActive = status === "queued" || status === "rendering";
  useEffect(() => {
    if (!isOn || !isActive) return;
    let isOver = false;
    let stop = () => {};
    // Supabase's library is large, so it is only loaded when there is something to wait for.
    import("@/lib/supabase/browser")
      .then(({ watchRenders }) => watchRenders(videoId, ask))
      .then((stopWatching) => {
        // Somebody may have left the page in the meantime.
        if (isOver) stopWatching();
        else stop = stopWatching;
      })
      .catch(() => {}); // Without it, asking every 30 seconds has to be enough.
    return () => {
      isOver = true;
      stop();
    };
  }, [isOn, isActive, videoId, ask]);

  return { ...state, isActive, ask };
}
