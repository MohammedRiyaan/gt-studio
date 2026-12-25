"use client";

import { type ChangeEvent, type FocusEvent, type FormEvent, useEffect, useState } from "react";
import type { Result } from "@/lib/login-actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-rule";

const NO_INTERNET = "No connection. Check your internet, then try again.";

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

/**
 * What the three login forms have in common: check the fields, send them to the server once,
 * and show a message if something went wrong. "send" is one of the actions in lib/login-actions.ts.
 */
export function useLoginForm(send: (form: FormData) => Promise<Result>, onDone: () => void) {
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [problem, setProblem] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  // Next.js keeps a page in memory after leaving it. This gives the next visit a fresh form.
  useEffect(
    () => () => {
      setErrors({});
      setProblem(undefined);
      setIsBusy(false);
    },
    [],
  );

  // After leaving a field: check it, but don't complain about one that is still empty.
  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const input = event.target;
    const error = input.value ? checkField(input) : undefined;
    setErrors((current) => ({ ...current, [input.name]: error }));
  }

  // While typing: remove an error as soon as it is fixed. Doing that only after leaving the field
  // would move the button away at the moment somebody presses it.
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    // All fields, because changing one password can also fix the error at the other one.
    const inputs = [...(event.target.form?.querySelectorAll("input") ?? [])];
    const fixed = inputs.filter((input) => errors[input.name] && !checkField(input));
    if (fixed.length > 0) {
      setErrors({ ...errors, ...Object.fromEntries(fixed.map(({ name }) => [name, undefined])) });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    const form = event.currentTarget;
    const inputs = [...form.querySelectorAll("input")];
    setErrors(Object.fromEntries(inputs.map((input) => [input.name, checkField(input)])));
    setProblem(undefined);
    const firstWrong = inputs.find(checkField);
    if (firstWrong) return firstWrong.focus();

    setIsBusy(true);
    try {
      const result = await send(new FormData(form));
      // When it worked, the button stays busy until the next page is there.
      if (!result.problem) return onDone();
      setProblem(result.problem);
    } catch {
      setProblem(NO_INTERNET); // The website itself couldn't be reached
    }
    setIsBusy(false);
  }

  return {
    errors,
    problem,
    isBusy,
    fieldEvents: { onBlur: handleBlur, onChange: handleChange },
    // "post" keeps the password out of the web address, even if JavaScript hasn't loaded yet.
    // "noValidate" turns off the browser's own pop-ups, because we show clearer messages.
    formProps: { method: "post", noValidate: true, onSubmit: handleSubmit },
  };
}
