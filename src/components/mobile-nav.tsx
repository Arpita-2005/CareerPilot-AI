"use client";

import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";

/**
 * Mobile navigation: a fixed bottom bar with the four core-journey steps plus a
 * "More" sheet for the extras. The old horizontally scrolling row of eight tabs
 * forced a sideways swipe on a phone, so the core path now stays visible and the
 * secondary sections live one tap away.
 */
const CORE = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/explore", label: "Explore" },
  { href: "/assessment", label: "Assess" },
  { href: "/gap", label: "Gaps" },
  { href: "/roadmap", label: "Roadmap" },
];

const EXTRA = [
  { href: "/projects", label: "Projects" },
  { href: "/coach", label: "Coach" },
  { href: "/interview", label: "Interview" },
  { href: "/export", label: "Passport" },
  { href: "/about", label: "About" },
];

export function MobileNav({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);
  const extraActive = EXTRA.some((item) => item.href === active);

  return (
    <>
      <nav className="bottomnav" aria-label="Main sections">
        {CORE.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`bottomnav-item${active === item.href ? " bottomnav-on" : ""}`}
            aria-current={active === item.href ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          className={`bottomnav-item${extraActive || open ? " bottomnav-on" : ""}`}
          aria-expanded={open}
          aria-controls="more-sections"
          onClick={() => setOpen((value) => !value)}
        >
          More
        </button>
      </nav>

      {open && typeof document !== "undefined"
        ? createPortal(
            // Rendered into <body>: the bar lives inside the blurred header, which
            // would otherwise act as the containing block for position:fixed and
            // push the sheet off the top of the screen.
            <div className="sheet-backdrop" role="presentation" onClick={() => setOpen(false)}>
              <div
                className="sheet"
                id="more-sections"
                role="dialog"
                aria-modal="true"
                aria-label="More sections"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="sheet-head">
                  <span className="tiny mono">More sections</span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                    Close
                  </button>
                </div>
                {EXTRA.map((item) => (
                  <Link key={item.href} href={item.href} className="sheet-item" onClick={() => setOpen(false)}>
                    {item.label}
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
