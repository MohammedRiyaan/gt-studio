import { Trash2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getDownloadsToday } from "@/lib/download-check";
import { getSpaceOf, getStorageSpace } from "@/lib/storage-space";
import { KEPT_DAYS } from "@/lib/upload-age";

/** Shows nothing until the storage is nearly full. It belongs at the top of the page, where nobody misses it. */
export async function StorageWarning() {
  const space = await getStorageSpace();
  if (!space?.isNearlyFull) return null;
  return (
    <div className="mb-6 edges">
      <Notice tone="warning">
        <p>
          The storage is nearly full: {space.used} of {space.free}.
        </p>
        <p className="mt-1 font-normal">
          When it is full, uploads and new videos stop working. To make room now, delete the photos
          and clips of approved videos, or an event you no longer need. Photos and clips are deleted
          by themselves after {KEPT_DAYS} days.
        </p>
        <FreeUpLink />
      </Notice>
    </div>
  );
}

export async function StorageMeter() {
  const space = await getStorageSpace();
  return (
    <section>
      <h2 className="mb-3 heading">Storage</h2>
      {space ? (
        <>
          <ProgressBar
            label={`${space.used} of ${space.free} used`}
            value={space.percent}
            note={`Photos and clips are deleted ${KEPT_DAYS} days after the upload. Finished videos stay.`}
          />
          {/* When the storage is nearly full, the button is in the warning above. */}
          {!space.isNearlyFull && <FreeUpLink />}
        </>
      ) : (
        <p className="text-muted">{NO_ANSWER}</p>
      )}
    </section>
  );
}

/** Beside the storage: how much of the free downloads of the day the renders need. The storage doesn't tell the rest. */
export async function DownloadMeter() {
  const downloads = await getDownloadsToday();
  return (
    <section>
      <h2 className="mb-3 heading">Downloads today</h2>
      {downloads ? (
        <ProgressBar
          label={
            downloads.isReached
              ? "Used up for today"
              : `${downloads.today} of about ${downloads.free} for renders`
          }
          value={downloads.percent}
          note={
            downloads.isReached
              ? "Videos can't be watched, downloaded or rendered now. It starts again at 5:30 in the morning."
              : "Watching and downloading videos also counts, but isn't included here. It starts again at 5:30 in the morning."
          }
        />
      ) : (
        <p className="text-muted">{NO_ANSWER}</p>
      )}
    </section>
  );
}

export const NO_ANSWER = "The storage doesn't answer right now. Reload the page to try again.";

const FreeUpLink = () => (
  <ButtonLink
    href="/events/free-up"
    variant="secondary"
    icon={<Trash2 aria-hidden="true" />}
    className="mt-3 w-full sm:w-auto"
  >
    Free up space
  </ButtonLink>
);

/** Next to the title of an event's videos: what all its files take up */
export async function EventSpace({ eventId }: { eventId: string }) {
  const space = await getSpaceOf({ eventId });
  if (!space) return <p className="text-sm text-muted">{NO_ANSWER}</p>;
  return (
    <p className="text-sm text-muted tabular-nums">
      {space.size}, {space.share} of {space.free}
    </p>
  );
}

/** In the list of videos: what all files of a video take up, also its photos and clips. */
export async function VideoSpace({ eventId, videoId }: { eventId: string; videoId: string }) {
  const space = await getSpaceOf({ eventId, videoId });
  return space ? (
    <>
      <span className="font-medium">{space.size}</span>{" "}
      <span className="whitespace-nowrap text-muted lg:block">{space.share}</span>
    </>
  ) : (
    <span className="text-muted">No answer</span>
  );
}
