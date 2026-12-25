"use client";

import { ChevronDown, CircleAlert, Eye, EyeOff } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";

type FieldTextProps = {
  label: string;
  /** Short help below the field. An error takes its place. */
  hint?: string;
  error?: string;
};

const controlClass =
  "mt-2 block h-12 w-full rounded-control border border-field bg-white px-4 text-base text-navy transition-colors hover:border-navy focus-visible:outline-navy aria-invalid:border-danger aria-invalid:bg-danger-soft/40 aria-invalid:focus-visible:outline-danger disabled:cursor-not-allowed disabled:border-line disabled:bg-canvas disabled:text-muted";

/** The label above and the hint or error below. Shared by all fields with one box. */
function Field({
  id,
  label,
  hint,
  error,
  children,
}: FieldTextProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {children}
      <FieldNote id={id} hint={hint} error={error} />
    </div>
  );
}

function FieldNote({ id, hint, error }: Partial<FieldTextProps> & { id: string }) {
  if (error) {
    return (
      <p id={`${id}-note`} className="mt-2 flex gap-2 text-sm font-medium text-danger">
        <CircleAlert aria-hidden="true" className="mt-px size-4.5 shrink-0" />
        {error}
      </p>
    );
  }
  if (!hint) return null;
  return (
    <p id={`${id}-note`} className="mt-2 text-sm text-muted">
      {hint}
    </p>
  );
}

/** Connects the hint or error to the field, so screen readers read it out. */
function noteProps(id: string, { hint, error }: Partial<FieldTextProps>) {
  return {
    id,
    "aria-invalid": Boolean(error),
    "aria-describedby": error || hint ? `${id}-note` : undefined,
  };
}

export function TextField({
  label,
  hint,
  error,
  ...props
}: FieldTextProps & Omit<ComponentProps<"input">, "id" | "className">) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <input {...props} {...noteProps(id, { hint, error })} className={controlClass} />
    </Field>
  );
}

/** A text field that hides what is typed, with a button to show it. */
export function PasswordField({
  label,
  hint,
  error,
  ...props
}: FieldTextProps & Omit<ComponentProps<"input">, "id" | "className" | "type">) {
  const id = useId();
  const [isShown, setIsShown] = useState(false);
  const Icon = isShown ? EyeOff : Eye;
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input
          {...props}
          {...noteProps(id, { hint, error })}
          type={isShown ? "text" : "password"}
          // While it is shown, the browser must not "correct" it or send it to a spelling service.
          spellCheck={false}
          autoCapitalize="none"
          className={`${controlClass} pr-13`}
        />
        <button
          type="button"
          aria-label={isShown ? "Hide password" : "Show password"}
          onClick={() => setIsShown(!isShown)}
          className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:text-navy focus-visible:outline-navy"
        >
          <Icon aria-hidden="true" className="size-5" />
        </button>
      </div>
    </Field>
  );
}

/** Opens the phone's own list, which is the easiest one to use with a thumb. */
export function SelectField({
  label,
  hint,
  error,
  children,
  ...props
}: FieldTextProps & Omit<ComponentProps<"select">, "id" | "className">) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          {...props}
          {...noteProps(id, { hint, error })}
          className={`${controlClass} appearance-none truncate pr-12`}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 right-4 size-5 text-muted"
        />
      </div>
    </Field>
  );
}

/** Two or three choices that are all visible at once. The whole box of a choice can be tapped. */
export function ChoiceField({
  label,
  hint,
  error,
  options,
  ...props
}: FieldTextProps & {
  options: { value: string; label: string; description: string; picture?: ReactNode }[];
} & Omit<ComponentProps<"input">, "id" | "className" | "type" | "value" | "defaultValue">) {
  const id = useId();
  return (
    <fieldset aria-describedby={error || hint ? `${id}-note` : undefined}>
      <legend className="font-medium">{label}</legend>
      <div className="mt-2 grid gap-3 lg:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex cursor-pointer gap-3 rounded-control border bg-white p-4 transition-colors hover:border-navy has-checked:border-navy has-checked:bg-info-soft has-checked:ring-1 has-checked:ring-navy has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy ${error ? "border-danger" : "border-field"}`}
          >
            <input
              {...props}
              type="radio"
              value={option.value}
              aria-describedby={`${id}-${option.value}`}
              className="mt-0.5 size-5 shrink-0 outline-none"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{option.label}</span>
              <span id={`${id}-${option.value}`} className="mt-1 block text-sm text-muted">
                {option.description}
              </span>
            </span>
            {option.picture}
          </label>
        ))}
      </div>
      <FieldNote id={id} hint={hint} error={error} />
    </fieldset>
  );
}
