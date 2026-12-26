"use client";

import { useForm } from "@/components/use-form";
import { TextField } from "@/components/ui/field";
import { renameVideo } from "@/lib/event-actions";
import { checkVideoTitle, MAX_NAME_LENGTH } from "@/lib/event-rules";
import { FormBody } from "./form-body";
import { useLeave } from "./use-leave";

export function TitleForm({
  videoId,
  title,
  videoPage,
}: {
  videoId: string;
  title: string;
  videoPage: string;
}) {
  const leave = useLeave();
  const form = useForm(
    ({ value }) => checkVideoTitle(value),
    (data) => renameVideo(videoId, data),
    () => leave(videoPage, "Title saved"),
  );
  return (
    <FormBody form={form} submitLabel="Save title" busyLabel="Saving" cancelHref={videoPage}>
      <TextField
        label="Title"
        name="title"
        defaultValue={title}
        hint="People see this at the start of the video. A video that is already finished keeps its old title until you render it again."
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
