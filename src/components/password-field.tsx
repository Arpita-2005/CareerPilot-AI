"use client";

import { useId, useState } from "react";

/**
 * Password input with a show/hide toggle. Kept as a small client component so
 * the login page itself can stay a server component.
 */
export function PasswordField({
  id = "password",
  name = "password",
  label = "Password",
  autoComplete = "current-password",
  placeholder = "••••••••",
  hint,
}: {
  id?: string;
  name?: string;
  label?: string;
  autoComplete?: string;
  placeholder?: string;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="row" style={{ gap: 8 }}>
        <input
          className="input"
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required
        />
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-label={visible ? "Hode password" : "Show password"}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}
