"use client";

import { useEffect, useState } from "react";

type Theme = "dark" | "light";

/**
 * Light/dark switch. The choice is written to <html data-theme> and remembered in
 * localStorage; layout.tsx applies the stored value before paint so the page does
 * not flash the wrong background.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const stored = window.localStorage.getItem("cp-theme");
    const initial: Theme =
      stored === "light" || stored === "dark"
        ? stored
        : document.documentElement.dataset.theme === "light"
          ? "light"
          : "dark";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("cp-theme", next);
    } catch {
      // Private mode: the theme still applies for this page view.
    }
  }

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
    >
      <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}
