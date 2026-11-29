"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/lib/actions";
import { ThemeToggle } from "@/components/theme-toggle";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "You";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Avatar menu: the only place the secondary sections live on desktop, so the
 * top bar can stay at five destinations. Closes on outside click and Escape.
 */
export function UserMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="menu-wrap" ref={wrap}>
      <button
        type="button"
        className="avatar"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">{initials(name)}</span>
        <span className="sr-only">Account menu</span>
      </button>

      {open ? (
        <div className="menu" role="menu">
          <div className="menu-head">
            <strong style={{ fontSize: 15 }}>{name}</strong>
            <span className="small muted">Your account</span>
          </div>
          <Link role="menuitem" href="/onboarding" className="menu-item" onClick={() => setOpen(false)}>
            Profile
          </Link>
          <Link role="menuitem" href="/explore" className="menu-item" onClick={() => setOpen(false)}>
            Change career goal
          </Link>
          <Link role="menuitem" href="/gap" className="menu-item" onClick={() => setOpen(false)}>
            Skill gaps
          </Link>
          <Link role="menuitem" href="/export" className="menu-item" onClick={() => setOpen(false)}>
            Career passport
          </Link>
          <div className="menu-item" style={{ cursor: "default" }}>
            <span>Theme</span>
            <ThemeToggle />
          </div>
          <form action={logoutAction} style={{ margin: 0 }}>
            <button type="submit" className="menu-item menu-btn">
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
