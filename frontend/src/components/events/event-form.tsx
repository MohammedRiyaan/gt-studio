"use client";

import { FormBody } from "@/components/forms/form-body";
import { useForm } from "@/components/forms/use-form";
import { useLeave } from "@/components/forms/use-leave";
import { TextField } from "@/components/ui/field";
import { createEvent, updateEvent } from "@/lib/event-actions";
import {
  checkEventDate,
  checkEventName,
  FIRST_DAY,
  LAST_DAY,
  MAX_NAME_LENGTH,
} from "@/lib/event-rules";
import type { SchoolEvent } from "@/lib/events";

function checkField({ name, value, validity }: HTMLInputElement) {
  if (name === "name") return checkEventName(value);
  // A half-typed date counts as empty, but it needs a different message.
  if (name === "day") return validity.badInput ? "Enter the full date." : checkEventDate(value);
}

/** With an event it changes that one, without an event it makes a new one. */
export function EventForm({ event, today }: { event?: SchoolEvent; today?: string }) {
  const leave = useLeave();
  const form = useForm(
    checkField,
    (data) => (event ? updateEvent(event.id, data) : createEvent(data)),
    (result) =>
      leave(`/events/${event?.id ?? result.id}`, event ? "Changes saved" : "Event created"),
  );

  return (
    <FormBody
      form={form}
      submitLabel={event ? "Save changes" : "Create event"}
      busyLabel={event ? "Saving" : "Creating"}
      cancelHref={event ? `/events/${event.id}` : "/events"}
    >
      <TextField
        label="Event name"
        name="name"
        defaultValue={event?.name}
        hint="For example, Annual Day 2026"
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        enterKeyHint="next"
        required
        error={form.errors.name}
        {...form.fieldEvents}
      />
      <TextField
        label="Event date"
        name="day"
        type="date"
        defaultValue={event?.day ?? today}
        min={FIRST_DAY}
        max={LAST_DAY}
        required
        error={form.errors.day}
        {...form.fieldEvents}
      />
    </FormBody>
  );
}
