import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { readLogin } from "./supabase/connect";
import { createClient } from "./supabase/server";

/**
 * Who sent this request, and what may they do? Stops with an error if the database doesn't answer.
 * ("cache" means: ask only once, even if several parts of a page call it.)
 */
const readAccount = cache(async () => {
  const supabase = await createClient();
  const login = await readLogin(supabase);
  if (login.state === "unknown") throw new Error("Supabase didn't answer the login check.");
  if (login.state === "logged out") return "logged out";

  // Being logged in isn't enough: the person also needs a row in the table "accounts".
  const { data, error } = await supabase.from("accounts").select("role").maybeSingle();
  if (error) throw new Error(`The account can't be read: ${error.message}`);
  if (!data) return "no access";

  return { email: login.email, role: data.role as "admin" | "demo" };
});

/**
 * Every page after login starts with this. It gives back who is logged in, and sends everybody else
 * to the login page. proxy.ts checks the login too, but a page must never rely on that alone.
 */
export async function requireAccount() {
  const account = await readAccount();
  if (account === "logged out") redirect("/login");
  if (account === "no access") redirect("/login?message=no-access");
  return account;
}

const LOGIN_EXPIRED =
  "Your login has expired. Log in again in a new tab, then come back and try again.";

/** For pages that only make sense for the admin, such as forms. The demo account goes back to the events. */
export async function requireAdmin() {
  const account = await requireAccount();
  if (account.role !== "admin") redirect("/events");
  return account;
}

/**
 * For buttons and forms (server actions). It never leads away from the page, so nothing typed is lost.
 * Gives back a message if this person may not change anything, and undefined for the admin.
 */
export async function explainIfNotAdmin() {
  const account = await readAccount();
  if (account === "logged out") return LOGIN_EXPIRED;
  if (account === "no access" || account.role !== "admin") {
    return "This login can only look. Use the school's admin login to change something.";
  }
}

/** For requests that only read. The rules in database/ decide which events the demo account can see. */
export async function explainIfNoAccount() {
  const account = await readAccount();
  if (account === "logged out") return LOGIN_EXPIRED;
  if (account === "no access") return "This login has no access to School Video Maker.";
}
