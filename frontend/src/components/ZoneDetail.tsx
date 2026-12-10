import { ZONE_BY_ID, formatMoney, formatPct, type ZoneId, type ZoneTotals } from "@/lib/zones";

export function ZoneDetail({ zoneId, totals, total }: { zoneId: ZoneId; totals: ZoneTotals; total: number }) {
  const zone = ZONE_BY_ID[zoneId];
  const t = totals[zoneId];

  return (
    <aside className="zone-detail" style={{ ["--zone" as string]: zone.colour }} aria-live="polite">
      <p className="zone-tag">
        <span className="zone-swatch" aria-hidden /> {zone.short} · {zone.name}
      </p>
      <h3>{zone.headline}</h3>
      <p className="zone-summary">{zone.summary}</p>

      <dl className="zone-figures">
        <div>
          <dt>Seats</dt>
          <dd>{t.seats.toLocaleString("en-GB")}</dd>
        </div>
        <div>
          <dt>Share</dt>
          <dd>{formatPct(t.seats, total)}</dd>
        </div>
        <div>
          <dt>Cost a month</dt>
          <dd>{formatMoney(t.cost)}</dd>
        </div>
      </dl>

      <p className="zone-eyebrow">How we decide</p>
      <ul className="zone-points">
        {zone.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>

      <p className="zone-note">
        <strong>Active day rate</strong> = active days ÷ available days in the last 30 days. An active day is a
        day they sent at least one message. We have taken into account the days on leave: they are not counted
        as available, so time off doesn&apos;t make a seat look unused.
      </p>
    </aside>
  );
}
