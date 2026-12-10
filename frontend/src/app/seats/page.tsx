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
        <p className="eyebrow">IT · AI licence seats</p>
        <h1 className="hero-title">
          Every AI seat in one place. <em>Filter it.</em>
        </h1>
        <p className="lead">
          One row per licence seat, across every vendor. Each column has its own filter. Narrow it
          down to the seats you want to look at.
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
