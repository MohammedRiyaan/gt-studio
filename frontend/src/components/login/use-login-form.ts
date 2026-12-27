"use client";

import { useForm } from "@/components/forms/use-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-rule";
import type { Result } from "@/lib/result";

/** Returns what is wrong with a field, or undefined when it is fine. */
function checkField({ name, value, validity, form }: HTMLInputElement) {
  if (name === "email") {
    if (!value) return "Enter your email address.";
    if (!validity.valid) return "Enter a full email address, like name@example.com.";
  }
  if (name === "password" && !value) return "Enter your password.";
  if (name === "new-password" && value.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (name === "confirm-password") {
    if (!value) return "Enter the new password again.";
    if (form && value !== new FormData(form).get("new-password")) {
      return "The two passwords are different.";
    }
  }
}

/** The three login forms. "send" is one of the actions in lib/login-actions.ts. */
export const useLoginForm = (send: (form: FormData) => Promise<Result>, onDone: () => void) =>
  useForm(checkField, send, onDone);
