"use client";

import { useEffect, useState } from "react";
import { API_URL, apiGet, type Summary } from "@/lib/api";

type Status = { api: string; db: string };

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

// Placeholder home page: proves frontend -> API -> Supabase is wired up.
// The real dashboard UI replaces this.
export default function Home() {
  const [status, setStatus] = useState<Status>({ api: "checking…", db: "checking…" });
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    apiGet<{ status: string }>("/health")
      .then((r) => setStatus((s) => ({ ...s, api: r.status })))
      .catch((e) => setStatus((s) => ({ ...s, api: `error: ${e.message}` })));
    apiGet<{ status: string }>("/health/db")
      .then((r) => setStatus((s) => ({ ...s, db: r.status })))
      .catch((e) => setStatus((s) => ({ ...s, db: `error: ${e.message}` })));
    apiGet<Summary>("/api/summary").then(setSummary).catch(() => setSummary(null));
  }, []);

  return (
    <main className="mx-auto w-full max-w-3xl p-10 font-sans">
      <h1 className="text-3xl font-semibold">AI License Tracker</h1>
      <p className="mt-2 text-sm text-neutral-500">Infrastructure check · API: {API_URL}</p>

      <section className="mt-8 grid grid-cols-2 gap-4">
        <StatusCard label="Backend API" value={status.api} />
        <StatusCard label="Supabase database" value={status.db} />
      </section>

      {summary && (
        <section className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Stat label="Licences" value={summary.total_licenses} />
          <Stat label="Seats purchased" value={summary.seats_purchased} />
          <Stat label="Active seats (30d)" value={summary.active_seats_30d} />
          <Stat label="Idle seats" value={summary.seats_idle} />
          <Stat label="Monthly spend" value={gbp.format(summary.monthly_spend)} />
          <Stat label="Unused spend / month" value={gbp.format(summary.monthly_spend_unused)} />
        </section>
      )}
    </main>
  );
}

function StatusCard({ label, value }: { label: string; value: string }) {
  const ok = value === "ok";
  return (
    <div className="rounded-lg border p-4">
      <div className="text-sm text-neutral-500">{label}</div>
      <div className={`mt-1 font-medium ${ok ? "text-green-600" : "text-amber-600"}`}>{value}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border p-4">
      <div className="text-sm text-neutral-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
