"use client";

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import { useRetryOnline } from "./load-problem";

/** A small picture from the storage. If there is none, or if it can't be loaded, "instead" is shown. */
export function SmallPicture({
  src,
  instead,
  onFail,
  loading = "lazy",
  className = "size-full object-cover",
}: {
  src?: string;
  instead: ReactNode;
  onFail?: () => void;
  loading?: "lazy" | "eager";
  className?: string;
}) {
  const picture = useRef<HTMLImageElement>(null);
  // Remembers which link failed, so a new link gets a new chance.
  const [failedSrc, setFailedSrc] = useState<string>();

  function handleError() {
    setFailedSrc(src);
    onFail?.();
  }

  // The picture can fail while the page is still being prepared, before "onError" below is listening.
  const checkForError = useEffectEvent(() => {
    if (picture.current?.complete && picture.current.naturalWidth === 0) handleError();
  });
  useEffect(() => checkForError(), [src]);

  useRetryOnline(failedSrc !== undefined, () => setFailedSrc(undefined));

  if (!src || failedSrc === src) return instead;
  return (
    // No "alt": the text beside the picture, or the button on top of it, says what it is.
    // eslint-disable-next-line @next/next/no-img-element -- already small, and its link is private
    <img
      ref={picture}
      src={src}
      alt=""
      loading={loading}
      decoding="async"
      onError={handleError}
      className={className}
    />
  );
}
