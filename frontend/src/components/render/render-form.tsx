"use client";

import { useState } from "react";
import { FormBody } from "@/components/forms/form-body";
import { useForm } from "@/components/forms/use-form";
import { useLeave } from "@/components/forms/use-leave";
import { ChoiceField, SelectField } from "@/components/ui/field";
import { useIsUploading } from "@/components/uploads/upload-queue";
import { startRender } from "@/lib/event-actions";
import { checkQuality, MUSIC_NAMES, QUALITY_NAMES, STILL_UPLOADING } from "@/lib/render-rules";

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
  const [music, setMusic] = useState("fresh-lift");
  const isUploading = useIsUploading(videoId);
  const form = useForm(
    checkField,
    async (data) => (isUploading ? { problem: STILL_UPLOADING } : startRender(videoId, data)),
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
        value={music}
        onChange={({ target }) => setMusic(target.value)}
        hint="The music gets quiet while a clip's own sound plays."
      >
        {Object.entries(MUSIC_NAMES).map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </SelectField>
      {/* 25 seconds of the track. Nothing is loaded before "play" is pressed. */}
      {music !== "none" && (
        <audio
          key={music}
          src={`/music/${music}.mp3`}
          aria-label="Listen to the music"
          controls
          preload="none"
          className="-mt-2 w-full"
        />
      )}
    </FormBody>
  );
}
