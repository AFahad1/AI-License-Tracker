"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/seats", label: "AI License Seats" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="topbar">
      <div className="page-wrap topbar-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden />
          <span className="brand-text">AI License Tracker</span>
        </Link>
        <span className="brand-divider" aria-hidden />
        <nav className="topnav" aria-label="Pages">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="topnav-link"
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <span className="topbar-count">Hi Maya</span>
      </div>
    </header>
  );
}

export function LoadNotice({ status, message }: { status: "loading" | "error"; message?: string }) {
  if (status === "loading") return <div className="notice">Loading seats…</div>;
  return (
    <div className="notice error">
      Couldn&apos;t load the seats: {message}. Check that the backend is running.
    </div>
  );
}
