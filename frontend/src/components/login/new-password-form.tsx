"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { saveNewPassword } from "@/lib/login-actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-rule";
import { TextLink } from "./text-link";
import { useLoginForm } from "./use-login-form";

export function NewPasswordForm({ email }: { email: string }) {
  const [isSaved, setIsSaved] = useState(false);
  const { errors, problem, isBusy, fieldEvents, formProps } = useLoginForm(saveNewPassword, () =>
    setIsSaved(true),
  );

  return (
    <>
      <div role="status" className="mt-8 empty:hidden">
        {isSaved && (
          <Notice tone="success">Your new password is saved, and you are logged in.</Notice>
        )}
      </div>

      {isSaved ? (
        <p className="mt-3 text-center">
          <TextLink href="/events">Go to Events</TextLink>
        </p>
      ) : (
        <form {...formProps} className="mt-8">
          {/* Not visible. It tells password managers which login the new password belongs to. */}
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={email}
            readOnly
            hidden
          />
          <PasswordField
            label="New password"
            name="new-password"
            autoComplete="new-password"
            enterKeyHint="done"
            required
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            error={errors["new-password"]}
            {...fieldEvents}
          />
          <div role="alert" className="mt-5 empty:hidden">
            {problem && <Notice tone="error">{problem}</Notice>}
          </div>
          <Button
            type="submit"
            busyLabel={isBusy ? "Saving" : undefined}
            className="mt-8 w-full focus-visible:outline-navy"
          >
            Save password
          </Button>
          <p className="mt-3 text-center">
            <TextLink href="/forgot-password">Ask for a new link</TextLink>
          </p>
        </form>
      )}
    </>
  );
}
