"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/**
 * Submit button with a real pending state.
 *
 * Every long action in CareerPilot (gap analysis, roadmap generation, coaching,
 * interview scoring) can wait on a model call. Without this the student sees a
 * dead button for several seconds, which reads as a broken app on stage.
 *
 * `disabled` while pending also prevents accidental double submits that would
 * create duplicate gap analyses or roadmaps.
 */
export function SubmitButton({
  children,
  pendingLabel,
  className = "btn btn-primary",
  name,
  value,
  title,
  ariaLabel,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  name?: string;
  value?: string;
  title?: string;
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      type="submit"
      name={name}
      value={value}
      title={title}
      aria-label={ariaLabel}
      aria-busy={pending}
      disabled={pending}
    >
      {pending ? (
        <span className="pending-inline">
          <span className="spinner" aria-hidden="true" />
          {pendingLabel ?? "Working…"}
        </span>
      ) : (
        children
      )}
    </button>
  );
}

/** Inline status line for forms whose submit button is not the only feedback. */
export function FormPending({ label = "Generating with your profile context…" }: { label?: string }) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <p className="tiny pending-note" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" /> {label}
    </p>
  );
}

/** Small checkbox-style toggle (roadmap tasks) that shows progress while saving. */
export function TaskToggle({ done }: { done: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`check ${done ? "check-on" : ""}${pending ? " check-pending" : ""}`}
      title={done ? "Mark as not done" : "Mark as done"}
      aria-label={done ? "Mark as not done" : "Mark as done"}
      aria-busy={pending}
    >
      {pending ? <span className="spinner spinner-dark" aria-hidden="true" /> : done ? "✓" : ""}
    </button>
  );
}
