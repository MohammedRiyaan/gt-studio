"use client";

import { ChevronRight, ImageOff, RotateCw, VideoOff } from "lucide-react";
import { type SyntheticEvent, useState } from "react";
import type { ReportFile } from "@/app/api/videos/[videoId]/renders/[renderId]/report/route";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { LoadingArea, Placeholder } from "@/components/ui/placeholder";
import type { Counts } from "@/lib/renders";
import type { Media } from "@/lib/videos";

type Answer = { files?: ReportFile[]; problem?: string };

/** What a render used and what not, and why. The two lists are loaded when one of them is opened. */
export function RenderReport({
  videoId,
  renderId,
  counts: { kept, removed, reason },
  media,
}: {
  videoId: string;
  renderId: string;
  counts: Counts;
  /** For the small pictures. A name such as IMG_2031.jpg says little. */
  media: Media[];
}) {
  const [answer, setAnswer] = useState<Answer>();
  const total = kept + removed;
  if (total === 0) return null;

  async function load() {
    setAnswer(undefined);
    try {
      const response = await fetch(`/api/videos/${videoId}/renders/${renderId}/report`);
      setAnswer(await response.json());
    } catch {
      setAnswer({ problem: "No connection. Check your internet, then try again." });
    }
  }

  function handleToggle({ currentTarget }: SyntheticEvent<HTMLDetailsElement>) {
    if (currentTarget.open && !answer?.files) load();
  }

  const lists = [
    { result: "removed", count: removed, title: `${removed} not used, and why` },
    { result: "kept", count: kept, title: `${kept} used` },
  ];
  return (
    <section>
      <h3 className="font-semibold">What was used</h3>
      {reason ? (
        <p className="mt-1 text-muted">
          {kept ? "Your file was used." : "Your file was not used."} {reason}.
        </p>
      ) : (
        <>
          <p className="mt-1 text-muted">
            {removed === 0
              ? `All ${total} files were used.`
              : `${kept} of ${total} files were used.`}
          </p>
          <div className="mt-3 divide-y divide-line border-y border-line">
            {lists.map(
              ({ result, count, title }) =>
                count > 0 && (
                  <details key={result} onToggle={handleToggle} className="group">
                    <summary className="-mx-2 flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-control px-2 font-medium transition-colors hover:bg-canvas active:bg-canvas [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        aria-hidden="true"
                        className="size-5 shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none"
                      />
                      <span className="tabular-nums">{title}</span>
                    </summary>
                    <FileList
                      files={answer?.files?.filter((file) => file.result === result)}
                      problem={answer?.problem}
                      media={media}
                      onTryAgain={load}
                    />
                  </details>
                ),
            )}
          </div>
        </>
      )}
    </section>
  );
}

function FileList({
  files,
  problem,
  media,
  onTryAgain,
}: {
  files?: ReportFile[];
  problem?: string;
  media: Media[];
  onTryAgain: () => void;
}) {
  if (problem) {
    return (
      <div role="alert" className="space-y-3 pb-4">
        <Notice tone="error">{problem}</Notice>
        <Button variant="secondary" icon={<RotateCw aria-hidden="true" />} onClick={onTryAgain}>
          Load list
        </Button>
      </div>
    );
  }
  if (!files) {
    return (
      <LoadingArea label="Loading the list">
        <Placeholder className="mb-4 h-14" />
      </LoadingArea>
    );
  }
  const pictures = new Map(media.map(({ id, thumbnail }) => [id, thumbnail]));
  // Files with the same kind of reason stand together.
  const sorted = [...files].sort((a, b) => a.code.localeCompare(b.code));
  return (
    <ul className="space-y-3 pt-1 pb-4">
      {sorted.map(({ id, name, kind, reason }) => (
        <li key={id} className="flex items-center gap-3">
          <SmallPicture src={pictures.get(id)} kind={kind} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{name}</p>
            <p className="text-sm wrap-anywhere text-muted">{reason}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function SmallPicture({ src, kind }: { src?: string; kind: Media["kind"] }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const Icon = kind === "clip" ? VideoOff : ImageOff;
  return (
    <div className="flex size-14 shrink-0 items-center justify-center overflow-clip rounded-lg bg-line text-muted">
      {src && failedSrc !== src ? (
        // eslint-disable-next-line @next/next/no-img-element -- already small, and its link is private
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="size-full object-cover"
        />
      ) : (
        <Icon aria-hidden="true" className="size-5" />
      )}
    </div>
  );
}
