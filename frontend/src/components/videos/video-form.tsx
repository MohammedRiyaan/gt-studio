"use client";

import { FormBody } from "@/components/forms/form-body";
import { useForm } from "@/components/forms/use-form";
import { useLeave } from "@/components/forms/use-leave";
import { ChoiceField, TextField } from "@/components/ui/field";
import { createVideo } from "@/lib/event-actions";
import {
  checkVideoTitle,
  checkVideoType,
  MAX_NAME_LENGTH,
  VIDEO_TYPE_NAMES,
} from "@/lib/event-rules";
import type { SchoolEvent } from "@/lib/events";
import { VideoShape } from "./video-shape";

const types = [
  {
    value: "reel",
    label: VIDEO_TYPE_NAMES.reel,
    description: "Tall, for phones. Made from 1 to 10\u00a0clips, up to 60\u00a0seconds together.",
    picture: <VideoShape type="reel" />,
  },
  {
    value: "youtube",
    label: VIDEO_TYPE_NAMES.youtube,
    description: "Wide, 2-5 minutes. Made from many photos and clips.",
    picture: <VideoShape type="youtube" />,
  },
];

function checkField({ name, value, form }: HTMLInputElement) {
  if (name === "title") return checkVideoTitle(value);
  // There is one input for each choice, so ask the form which one is chosen.
  if (name === "type") return checkVideoType(String(form && new FormData(form).get("type")));
}

export function VideoForm({ event }: { event: SchoolEvent }) {
  const leave = useLeave();
  const form = useForm(
    checkField,
    (data) => createVideo(event.id, data),
    () => leave(`/events/${event.id}`, "Video created"),
  );

  return (
    <FormBody
      form={form}
      submitLabel="Create video"
      busyLabel="Creating"
      cancelHref={`/events/${event.id}`}
    >
      <ChoiceField
        label="Video type"
        name="type"
        options={types}
        required
        error={form.errors.type}
        {...form.fieldEvents}
      />
      <TextField
        label="Title"
        name="title"
        defaultValue={event.name}
        hint="People see this at the start of the video."
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        enterKeyHint="done"
        required
        error={form.errors.title}
        {...form.fieldEvents}
      />
    </FormBody>
  );
}
