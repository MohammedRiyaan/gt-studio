"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { watchTheme } from "@/lib/theme";
import { createUploadSky, type SkyState } from "./upload-sky";

/** The sky behind choosing and uploading files, with its words on top. The picture itself says nothing new. */
export function UploadScene({ sky, children }: { sky: SkyState; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = useRef<ReturnType<typeof createUploadSky>>(undefined);

  useEffect(() => {
    const created = createUploadSky(canvas.current!);
    drawn.current = created;
    const stopWatching = watchTheme(created.repaint);
    return () => {
      stopWatching();
      created.stop();
      drawn.current = undefined;
    };
  }, []);
  useEffect(() => drawn.current?.update(sky), [sky]);

  return (
    <div className="upload-scene">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="words">{children}</div>
    </div>
  );
}
