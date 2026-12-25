"use client";

import { useForm } from "@/components/use-form";
import { ChoiceField, SelectField } from "@/components/ui/field";
import { isActive, useUploads } from "@/components/uploads/upload-queue";
import { startRender } from "@/lib/event-actions";
import { checkQuality, MUSIC_NAMES, QUALITY_NAMES } from "@/lib/render-rules";
import { FormBody } from "./form-body";
import { useLeave } from "./use-leave";

const qualities = [
  {
    value: "preview",
    label: QUALITY_NAMES.preview,
    description: "A rough picture, ready sooner. For checking the video.",
  },
  {
    value: "final",
    label: QUALITY_NAMES.final,
    description: "Full quality, for posting. Takes longer.",
  },
];

function checkField({ name, form }: HTMLInputElement) {
  // There is one input for each choice, so ask the form which one is chosen.
  if (name === "quality") return checkQuality(String(form && new FormData(form).get("quality")));
}

export function RenderForm({ videoId, videoPage }: { videoId: string; videoPage: string }) {
  const leave = useLeave();
  const isUploading = useUploads().some((upload) => upload.videoId === videoId && isActive(upload));
  const form = useForm(
    checkField,
    // Files that are still on their way would be missing in the video.
    async (data) =>
      isUploading
        ? { problem: "Photos or clips are still uploading. Wait until they have arrived." }
        : startRender(videoId, data),
    () => leave(videoPage, "Sent to the render laptop"),
  );

  return (
    <FormBody form={form} submitLabel="Start render" busyLabel="Starting" cancelHref={videoPage}>
      <ChoiceField
        label="Quality"
        name="quality"
        options={qualities}
        required
        error={form.errors.quality}
        {...form.fieldEvents}
      />
      <SelectField
        label="Music"
        name="music"
        defaultValue="fresh-lift"
        hint="The music gets quiet while a clip's own sound plays."
      >
        {Object.entries(MUSIC_NAMES).map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </SelectField>
    </FormBody>
  );
}
