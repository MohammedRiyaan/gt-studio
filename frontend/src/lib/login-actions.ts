"use server";

import { type AuthError, isAuthRetryableFetchError } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { MIN_PASSWORD_LENGTH } from "./password-rule";
import type { Result } from "./result";
import { connectForResetEmail } from "./supabase/connect";
import { createClient } from "./supabase/server";

// What the login forms do on the server. Anybody on the internet can call these, so each one checks its input itself.

const NO_ANSWER = "The login service isn't answering right now. Wait a minute, then try again.";
const NO_ACCESS = "This login has no access to GT Studio. Use the school's admin login.";

export async function logIn(form: FormData): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: text(form, "email"),
    password: text(form, "password"),
  });
  if (error) return { problem: explain(error) };

  // The password is right. Is this person also in our own list of accounts?
  const { data, error: listError } = await supabase.from("accounts").select("role").maybeSingle();
  if (data) return {};
  if (listError) console.error("The account can't be read:", listError.message);
  await supabase.auth.signOut({ scope: "local" });
  return { problem: listError ? NO_ANSWER : NO_ACCESS };
}

/** Logs out on this device only. Other phones and laptops stay logged in. */
export async function logOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  // The cookie is gone from this device in any case, so there is nothing to show.
  if (error) console.error("Supabase didn't confirm the log out:", error.message);
}

export async function sendResetLink(form: FormData): Promise<Result> {
  const supabase = connectForResetEmail();
  // The link leads back to the address the visitor uses now. Supabase only accepts addresses from its own list.
  const site = (await headers()).get("origin");
  const { error } = await supabase.auth.resetPasswordForEmail(text(form, "email"), {
    redirectTo: `${site}/auth/confirm`,
  });
  return error ? { problem: explain(error) } : {};
}

/** The link in the email brings a short-lived login along. This turns it into a normal one on this device. */
export async function openResetLink(accessToken: string, refreshToken: string): Promise<Result> {
  const supabase = await createClient();
  // Supabase checks both values. Made-up ones are refused.
  const { error } = await supabase.auth.setSession({
    access_token: String(accessToken),
    refresh_token: String(refreshToken),
  });
  return error ? { problem: explain(error) } : {};
}

export async function saveNewPassword(form: FormData): Promise<Result> {
  const password = text(form, "new-password");
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { problem: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  const supabase = await createClient();
  // Many people share the demo login. The database refuses it too (0016_demo_login_is_fixed.sql), without saying why.
  const { data } = await supabase.from("accounts").select("role").maybeSingle();
  if (data?.role === "demo") return { problem: "The password of the demo login can't be changed." };
  // Supabase only accepts this from somebody who is logged in. The link in the email does that.
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { problem: explain(error) } : {};
}

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/** Supabase's error codes: https://supabase.com/docs/guides/auth/debugging/error-codes */
function explain(error: AuthError) {
  if (isAuthRetryableFetchError(error)) return NO_ANSWER;
  switch (error.code) {
    case "invalid_credentials":
    case "validation_failed": // an email address or password that can't exist
      return "The email or password is wrong. Check both and try again.";
    case "email_not_confirmed":
      return "This login isn't confirmed yet. Confirm it in Supabase, under Authentication > Users.";
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes, then try again.";
    case "over_email_send_rate_limit":
      return "No new email was sent. Only 2 are possible each hour, at least a minute apart. Use the newest one in your inbox, or try again later.";
    case "email_address_not_authorized":
    case "email_address_invalid":
      return "No email can be sent to this address. Use the email address of the admin login.";
    case "same_password":
      return "This is already your password. Choose a different one.";
    case "weak_password":
      return "This password is too easy to guess. Make it longer, or mix letters, numbers and symbols.";
    case "bad_jwt":
    case "session_not_found":
    case "session_expired":
    case "reauthentication_needed":
      return "This link is no longer valid. Ask for a new one.";
  }
  if (error.name === "AuthSessionMissingError")
    return "This link is no longer valid. Ask for a new one.";
  console.error("Unexpected login problem:", error.code, error.message);
  return "Something unexpected went wrong. Try again in a minute.";
}
