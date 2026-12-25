"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { sendResetLink } from "@/lib/login-actions";
import { TextLink } from "./text-link";
import { useLoginForm } from "./use-login-form";

/** "reason" says why somebody was sent here. It is out of date once the email is on its way. */
export function ForgotPasswordForm({ reason }: { reason: ReactNode }) {
  const [isSent, setIsSent] = useState(false);
  const { errors, problem, isBusy, fieldEvents, formProps } = useLoginForm(sendResetLink, () =>
    setIsSent(true),
  );

  // Also brings the form back for the next visit, so another link can be asked for.
  useEffect(() => () => setIsSent(false), []);

  return (
    <>
      {!isSent && reason}
      <div role="status" className="mt-8 empty:hidden">
        {isSent && (
          // It never says whether the address exists, so nobody can use this form to find out.
          <Notice tone="success">
            <p>If this is the admin&apos;s address, an email is on its way.</p>
            <p className="mt-2 font-normal">
              Open its link in this same browser, within an hour. If nothing arrives in a few
              minutes, look in the spam folder.
            </p>
          </Notice>
        )}
      </div>

      {!isSent && (
        <form {...formProps} className="mt-8">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="send"
            required
            error={errors.email}
            {...fieldEvents}
          />
          <div role="alert" className="mt-5 empty:hidden">
            {problem && <Notice tone="error">{problem}</Notice>}
          </div>
          <Button
            type="submit"
            busyLabel={isBusy ? "Sending" : undefined}
            className="mt-8 w-full focus-visible:outline-navy"
          >
            Send link
          </Button>
        </form>
      )}
      <p className="mt-3 text-center">
        <TextLink href="/login">Back to log in</TextLink>
      </p>
    </>
  );
}
