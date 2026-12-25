import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { readLogin } from "./supabase/connect";
import { createClient } from "./supabase/server";

/**
 * Every page after login starts with this. It gives back who is logged in, and sends everybody else
 * to the login page. ("cache" means: ask only once, even if several parts of a page call it.)
 *
 * proxy.ts checks the login too, but a page must never rely on that alone.
 */
export const requireAccount = cache(async () => {
  const supabase = await createClient();
  const login = await readLogin(supabase);
  if (login.state === "unknown") throw new Error("Supabase didn't answer the login check.");
  if (login.state === "logged out") redirect("/login");

  // Being logged in isn't enough: the person also needs a row in the table "accounts".
  const { data, error } = await supabase.from("accounts").select("role").maybeSingle();
  if (error) throw new Error(`The account can't be read: ${error.message}`);
  if (!data) redirect("/login?message=no-access");

  return { email: login.email, role: data.role as "admin" | "demo" };
});
