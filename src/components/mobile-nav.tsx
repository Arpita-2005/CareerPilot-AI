"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Mobile navigation: five destinations with an icon and a label each, so the
 * core path is reachable with a thumb. Portalled into <body> because the sticky
 * header uses backdrop-filter, which would otherwise become the containing block
 * for position:fixed and park the bar over the header itself.
 */
const ITEMS = [
  {
    href: "/dashboard",
    label: "Home",
    icon: (
      <path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5" />
    ),
  },
  {
    href: "/roadmap",
    label: "My Plan",
    icon: <path d="M4 5h16M4 12h16M4 19h10" />,
  },
  {
    href: "/assessment",
    label: "Skills",
    icon: <path d="M4 19V9m5 10V5m5 14v-7m5 7V8" />,
  },
  {
    href: "/projects",
    label: "Projects",
    icon: <path d="M3 7h6l2 2h10v10H3z" />,
  },
  {
    href: "/coach",
    label: "Coach",
    icon: <path d="M4 5h16v11H9l-5 4z" />,
  },
];

export function MobileNav({ active }: { active?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <nav className="bottomnav" aria-label="Main sections">
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`bottomnav-item${active === item.href ? " bottomnav-on" : ""}`}
          aria-current={active === item.href ? "page" : undefined}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {item.icon}
          </svg>
          <span>{item.label}</span>
        </Link>
      ))}
    </nav>,
    document.body,
  );
}
