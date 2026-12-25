"use client";

import { type ChangeEvent, type FocusEvent, type FormEvent, useEffect, useState } from "react";
import type { Result } from "@/lib/result";

const NO_INTERNET = "No connection. Check your internet, then try again.";

/**
 * What all forms have in common: check the fields, send them to the server once, and show a message if
 * something went wrong. "check" returns what is wrong with a field, or undefined when it is fine.
 */
export function useForm(
  check: (input: HTMLInputElement) => string | undefined,
  send: (form: FormData) => Promise<Result>,
  onDone: (result: Result) => void,
) {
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
    const error = input.validity.valueMissing ? undefined : check(input);
    setErrors((current) => ({ ...current, [input.name]: error }));
  }

  // While typing: remove an error as soon as it is fixed. Doing that only after leaving the field
  // would move the button away at the moment somebody presses it.
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    // All fields, because changing one password can also fix the error at the other one.
    const inputs = [...(event.target.form?.querySelectorAll("input") ?? [])];
    const fixed = inputs.filter((input) => errors[input.name] && !check(input));
    if (fixed.length > 0) {
      setErrors({ ...errors, ...Object.fromEntries(fixed.map(({ name }) => [name, undefined])) });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    const form = event.currentTarget;
    const inputs = [...form.querySelectorAll("input")];
    setErrors(Object.fromEntries(inputs.map((input) => [input.name, check(input)])));
    setProblem(undefined);
    const firstWrong = inputs.find(check);
    if (firstWrong) return firstWrong.focus();

    setIsBusy(true);
    try {
      const result = await send(new FormData(form));
      // When it worked, the button stays busy until the next page is there.
      if (!result.problem) return onDone(result);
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
