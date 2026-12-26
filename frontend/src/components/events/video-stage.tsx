"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createCelebration } from "@/components/scene/celebration";
import type { VideoType } from "@/lib/event-rules";
import { wantsCalm } from "@/components/scene/tools";
import { watchTheme } from "@/lib/theme";

/**
 * Where a finished video is shown: the video stands above a small hill with students. When the admin approves it, a
 * light runs around the video, and the students celebrate (scene/celebration.ts). After that it stays golden.
 */
export function VideoStage({
  type,
  isApproved,
  isPreview,
  children,
}: {
  type: VideoType;
  isApproved: boolean;
  /** Previews can't be approved, so nobody waits below them. */
  isPreview: boolean;
  children: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const celebration = useRef<ReturnType<typeof createCelebration>>(undefined);
  // What the page showed first. Only a change while somebody is looking is worth a celebration.
  const [wasApproved, setWasApproved] = useState(isApproved);
  const [isNew, setIsNew] = useState(false);
  if (isApproved !== wasApproved) {
    setWasApproved(isApproved);
    setIsNew(isApproved);
  }

  const startsApproved = useRef(isApproved);
  useEffect(() => {
    if (isPreview) return;
    const created = createCelebration(canvas.current!, screen.current!, startsApproved.current);
    celebration.current = created;
    const stopWatching = watchTheme(created.repaint);
    return () => {
      stopWatching();
      created.stop();
    };
  }, [isPreview]);

  useEffect(() => {
    if (!isNew) return;
    startsApproved.current = true;
    // The question has just closed. On a phone the video is above the button, and must be in view now.
    const timer = setTimeout(() => {
      // The button that was pressed is gone, so the keyboard goes on from here.
      stage.current?.focus({ preventScroll: true });
      stage.current?.scrollIntoView({ block: "center", behavior: wantsCalm() ? "auto" : "smooth" });
      celebration.current?.approve();
    }, 250);
    return () => clearTimeout(timer);
  }, [isNew]);

  return (
    <div
      ref={stage}
      tabIndex={-1}
      className={`video-stage ${type === "reel" ? "is-tall" : ""} ${isApproved ? "is-approved" : ""} ${isNew ? "is-new" : ""}`}
    >
      {!isPreview && <canvas ref={canvas} aria-hidden="true" className="party" />}
      <div ref={screen} className="screen">
        <span aria-hidden="true" className="gold-edge" />
        {children}
      </div>
      {!isPreview && (
        <div aria-hidden="true" className="ground">
          <span className="horizon" />
        </div>
      )}
    </div>
  );
}

/** While a video waits for the render laptop, or is being made: an empty frame. A light passes through it. */
export function RenderStage({ type, isRendering }: { type: VideoType; isRendering: boolean }) {
  return (
    <div aria-hidden="true" className={`render-stage ${isRendering ? "is-rendering" : ""}`}>
      <span className="halo" />
      <span className="horizon" />
      <span className={`blank ${type === "reel" ? "is-tall" : ""}`} />
    </div>
  );
}
