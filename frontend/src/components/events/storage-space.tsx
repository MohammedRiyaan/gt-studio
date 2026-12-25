import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getStorageSpace } from "@/lib/storage-space";
import { KEPT_DAYS } from "@/lib/upload-age";
import { DeleteUsed } from "./delete-used";

/** Shows nothing until the storage is nearly full. It belongs at the top of the page, where nobody misses it. */
export async function StorageWarning() {
  const space = await getStorageSpace();
  if (!space?.isNearlyFull) return null;
  const { videos, size } = space.canBeDeleted;
  return (
    <div className="mb-6">
      <Notice tone="warning">
        <p>
          The storage is nearly full: {space.used} of {space.free}.
        </p>
        <p className="mt-1 font-normal">
          When it is full, uploads and new videos stop working. To make room now, delete{" "}
          {videos.length > 0 && "the photos and clips of approved videos, or "}
          an event you no longer need. Photos and clips are deleted by themselves after {
            KEPT_DAYS
          }{" "}
          days.
        </p>
        {videos.length > 0 && <DeleteUsed videos={videos} size={size} />}
      </Notice>
    </div>
  );
}

export async function StorageMeter() {
  const space = await getStorageSpace();
  return (
    <Card className="mt-6 px-4! sm:px-6!">
      <h2 className="mb-3 heading">Storage</h2>
      {space ? (
        <>
          <ProgressBar
            label={`${space.used} of ${space.free} used`}
            value={space.percent}
            note={`Photos and clips are deleted ${KEPT_DAYS} days after the upload. Finished videos stay.`}
          />
          {/* When the storage is nearly full, the button is in the warning above. */}
          {!space.isNearlyFull && space.canBeDeleted.videos.length > 0 && (
            <DeleteUsed {...space.canBeDeleted} />
          )}
        </>
      ) : (
        <p className="text-muted">
          The storage doesn&apos;t answer right now. Reload the page to try again.
        </p>
      )}
    </Card>
  );
}
