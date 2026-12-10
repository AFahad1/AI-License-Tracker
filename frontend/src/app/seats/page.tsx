"use client";

import { SeatsExplorer } from "@/components/SeatsExplorer";
import { LoadNotice, SiteHeader } from "@/components/SiteHeader";
import { useSeats } from "@/lib/useSeats";

export default function SeatsPage() {
  const { state, reload } = useSeats();

  return (
    <>
      <SiteHeader />

      <main className="page-wrap" style={{ paddingTop: 48 }}>
        <p className="eyebrow">IT · Take action</p>
        <h1 className="hero-title">
          Take back unused seats. <em>Filter by colour, then act.</em>
        </h1>
        <p className="lead">
          Filter to the seats nobody is using, tick them, then remove the licences or nudge the people
          first. Every action is saved with its date, and you can restore a seat at any time.
        </p>

        {state.status === "ready" ? (
          <SeatsExplorer seats={state.seats} onChanged={reload} />
        ) : (
          <LoadNotice status={state.status} message={state.status === "error" ? state.message : undefined} />
        )}
      </main>
    </>
  );
}
