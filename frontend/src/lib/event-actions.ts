"use server";

import { explainIfNotAdmin } from "./account";
import {
  checkEventDate,
  checkEventName,
  checkVideoTitle,
  checkVideoType,
  isId,
  tidy,
} from "./event-rules";
import type { Result } from "./result";
import { createClient } from "./supabase/server";

// What the buttons and forms for events do on the server. Anybody on the internet can call these, so each one
// checks the login and its input itself. The rules in database/ are the last lock.

// A slow answer can still have been saved, so this must not promise that nothing happened.
const NO_ANSWER =
  "The database didn't answer in time. Check in Events whether it worked, then try again.";
const EVENT_IS_GONE = "This event no longer exists. Go back to Events to see the current list.";

/** "id" is the new event. */
export async function createEvent(form: FormData): Promise<Result> {
  const event = readEvent(form);
  if (event.problem) return { problem: event.problem };
  return asAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("events")
      .insert(event.values)
      .select("id")
      .single();
    return error ? explain(error) : { id: data.id };
  });
}

export async function updateEvent(id: string, form: FormData): Promise<Result> {
  if (!isId(id)) return { problem: EVENT_IS_GONE };
  const event = readEvent(form);
  if (event.problem) return { problem: event.problem };
  return asAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("events")
      .update(event.values)
      .eq("id", id)
      .select("id");
    if (error) return explain(error);
    return data.length === 0 ? { problem: EVENT_IS_GONE } : {};
  });
}

/** Also deletes the event's videos and the list of its photos and clips. An event that is already gone is fine. */
export async function deleteEvent(id: string): Promise<Result> {
  if (!isId(id)) return { problem: EVENT_IS_GONE };
  return asAdmin(async (supabase) => {
    const { error } = await supabase.from("events").delete().eq("id", id);
    return error ? explain(error) : {};
  });
}

export async function createVideo(eventId: string, form: FormData): Promise<Result> {
  if (!isId(eventId)) return { problem: EVENT_IS_GONE };
  const type = text(form, "type");
  const title = text(form, "title");
  const problem = checkVideoType(type) ?? checkVideoTitle(title);
  if (problem) return { problem };
  return asAdmin(async (supabase) => {
    const { error } = await supabase
      .from("videos")
      .insert({ event_id: eventId, type, title: tidy(title) });
    return error ? explain(error) : {};
  });
}

/** Does the work only if the admin is logged in. Otherwise gives back a message. */
async function asAdmin(
  work: (supabase: Awaited<ReturnType<typeof createClient>>) => Promise<Result>,
): Promise<Result> {
  let problem;
  try {
    problem = await explainIfNotAdmin();
  } catch (error) {
    console.error(error);
    problem = NO_ANSWER;
  }
  return problem ? { problem } : work(await createClient());
}

function readEvent(form: FormData) {
  const name = text(form, "name");
  const day = text(form, "day");
  const problem = checkEventName(name) ?? checkEventDate(day);
  return { problem, values: { name: tidy(name), event_date: day } };
}

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function explain(error: { code: string; message: string }): Result {
  // 23503: the video belongs to an event that was deleted in the meantime
  if (error.code === "23503") return { problem: EVENT_IS_GONE };
  console.error("The database refused a change:", error.code, error.message);
  return { problem: NO_ANSWER };
}
