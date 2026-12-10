"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LoadNotice, SiteHeader } from "@/components/SiteHeader";
import { ZoneDetail } from "@/components/ZoneDetail";
import { ZoneLegend, ZonePie } from "@/components/ZonePie";
import type { Seat } from "@/lib/columns";
import { useSeats } from "@/lib/useSeats";
import { ZONES, formatMoney, formatPct, zoneTotals, type ZoneId } from "@/lib/zones";

function Overview({ seats }: { seats: Seat[] }) {
  const totals = useMemo(() => zoneTotals(seats), [seats]);
  const [selected, setSelected] = useState<ZoneId>("red");
  const total = seats.length;
  const unused = totals.red;
  const rarely = totals.orange;

  return (
    <>
      {/* 1 & 2 — the two numbers that matter */}
      <section className="headline-figures" aria-label="Key figures">
        <div className="figure-card">
          <p className="figure-label">Seats not being used</p>
          <p className="figure-value">{unused.seats.toLocaleString("en-GB")}</p>
          <p className="figure-text">
            of {total.toLocaleString("en-GB")} seats ({formatPct(unused.seats, total)}) had no active days in the last
            30 days. Another <strong>{rarely.seats.toLocaleString("en-GB")}</strong> are used once a week or less.
          </p>
        </div>
        <div className="figure-card">
          <p className="figure-label">You could save</p>
          <p className="figure-value">
            {formatMoney(unused.cost)}
            <span className="figure-unit"> a month</span>
          </p>
          <p className="figure-text">
            by reclaiming the unused seats. Up to <strong>{formatMoney(unused.cost + rarely.cost)} a month</strong> if
            you also reclaim the rarely used ones.
          </p>
        </div>
      </section>

      {/* 3 — the pie, with an explanation of the selected slice */}
      <section className="section">
        <p className="eyebrow">Where every seat stands</p>
        <h2 className="section-title">How much each seat is used</h2>
        <div className="pie-layout">
          <div className="pie-col">
            <ZonePie totals={totals} selected={selected} onSelect={setSelected} title="Seats by usage zone" />
            <ZoneLegend totals={totals} selected={selected} onSelect={setSelected} />
          </div>
          <ZoneDetail zoneId={selected} totals={totals} total={total} />
        </div>
      </section>

      {/* 4 — what each colour means */}
      <section className="section">
        <p className="eyebrow">What the colours mean</p>
        <h2 className="section-title">Three zones, sorted by use</h2>
        <div className="zone-cards">
          {ZONES.map((z, i) => (
            <button
              key={z.id}
              type="button"
              className="zone-card"
              style={{ ["--zone" as string]: z.colour }}
              aria-pressed={selected === z.id}
              onClick={() => setSelected(z.id)}
            >
              <span className="zone-num" aria-hidden>
                {i + 1}
              </span>
              <span className="zone-card-label">
                {z.short} · {z.name}
              </span>
              <span className="zone-card-title">{z.headline}</span>
              <span className="zone-card-text">{z.summary}</span>
              <span className="zone-card-count">
                {totals[z.id].seats.toLocaleString("en-GB")} seats <span aria-hidden>→</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section cta">
        <Link href="/seats" className="btn btn-primary">
          See every seat <span aria-hidden>→</span>
        </Link>
      </section>
    </>
  );
}

export default function Home() {
  const { state } = useSeats();

  return (
    <>
      <SiteHeader />

      <main className="page-wrap" style={{ paddingTop: 48 }}>
        <p className="eyebrow">IT · AI licence usage</p>
        <h1 className="hero-title">
          Who isn&apos;t using their AI seat. <em>And what it costs.</em>
        </h1>
        <p className="lead">
          Every seat is sorted by how often it was used in the last 30 days. Start with the red ones: nobody is using
          them.
        </p>

        {state.status === "ready" ? (
          <Overview seats={state.seats} />
        ) : (
          <LoadNotice status={state.status} message={state.status === "error" ? state.message : undefined} />
        )}
      </main>
    </>
  );
}
