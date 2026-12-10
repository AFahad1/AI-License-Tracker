"use client";

import type { KeyboardEvent } from "react";
import { ZONES, formatPct, type ZoneId, type ZoneTotals } from "@/lib/zones";

// A tilted ("3D") pie: an ellipse for the top, a darker wall along the front edge,
// and the selected slice pulled out from the centre.
const W = 640;
const H = 400;
const CX = W / 2;
const CY = 165;
const R = 290;
const RY = 150;
const DEPTH = 48;
const EXPLODE = 26;
const START = -Math.PI / 2; // first slice starts at 12 o'clock, then clockwise

type Slice = {
  id: ZoneId;
  a0: number;
  a1: number;
  colour: string;
  side: string;
  label: string;
  share: number;
};

function point(a: number, dy = 0, ox = 0, oy = 0): string {
  const x = CX + R * Math.cos(a) + ox;
  const y = CY + RY * Math.sin(a) + dy + oy;
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

function topPath(s: Slice, ox: number, oy: number): string {
  if (s.a1 - s.a0 >= Math.PI * 2 - 1e-6) {
    // One zone holds every seat: draw a full ellipse.
    return `M ${point(0, 0, ox, oy)} A ${R} ${RY} 0 1 1 ${point(Math.PI, 0, ox, oy)} A ${R} ${RY} 0 1 1 ${point(0, 0, ox, oy)} Z`;
  }
  const large = s.a1 - s.a0 > Math.PI ? 1 : 0;
  return `M ${CX + ox} ${CY + oy} L ${point(s.a0, 0, ox, oy)} A ${R} ${RY} 0 ${large} 1 ${point(s.a1, 0, ox, oy)} Z`;
}

// The visible outer wall is the part of the slice between 3 o'clock (0) and 9 o'clock (π).
function wallPath(s: Slice, ox: number, oy: number): string | null {
  const b0 = Math.max(s.a0, 0);
  const b1 = Math.min(s.a1, Math.PI);
  if (b1 <= b0) return null;
  const large = b1 - b0 > Math.PI ? 1 : 0;
  return [
    `M ${point(b0, 0, ox, oy)}`,
    `A ${R} ${RY} 0 ${large} 1 ${point(b1, 0, ox, oy)}`,
    `L ${point(b1, DEPTH, ox, oy)}`,
    `A ${R} ${RY} 0 ${large} 0 ${point(b0, DEPTH, ox, oy)}`,
    "Z",
  ].join(" ");
}

// The two cut faces of a pulled-out slice.
function cutPath(a: number, ox: number, oy: number): string {
  const c = `${CX + ox} ${CY + oy}`;
  const cd = `${CX + ox} ${CY + oy + DEPTH}`;
  return `M ${c} L ${point(a, 0, ox, oy)} L ${point(a, DEPTH, ox, oy)} L ${cd} Z`;
}

function offset(s: Slice, pulled: boolean): [number, number] {
  if (!pulled) return [0, 0];
  const m = (s.a0 + s.a1) / 2;
  return [EXPLODE * Math.cos(m), EXPLODE * (RY / R) * Math.sin(m)];
}

export function ZonePie({
  totals,
  selected,
  onSelect,
  title,
}: {
  totals: ZoneTotals;
  selected: ZoneId | null;
  onSelect: (id: ZoneId) => void;
  title: string;
}) {
  const total = ZONES.reduce((sum, z) => sum + totals[z.id].seats, 0);

  const present = ZONES.filter((z) => totals[z.id].seats > 0);
  const slices: Slice[] = present.map((z, i) => {
    const before = present.slice(0, i).reduce((sum, p) => sum + totals[p.id].seats, 0);
    const share = totals[z.id].seats / total;
    const a0 = START + (before / total) * Math.PI * 2;
    return {
      id: z.id,
      a0,
      a1: a0 + share * Math.PI * 2,
      colour: z.colour,
      side: z.side,
      label: `${z.name}: ${totals[z.id].seats.toLocaleString("en-GB")} seats, ${formatPct(totals[z.id].seats, total)}`,
      share,
    };
  });

  const onKey = (e: KeyboardEvent, id: ZoneId) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id);
    }
  };

  // Draw resting slices first, the pulled-out one last so it sits on top.
  const ordered = [...slices.filter((s) => s.id !== selected), ...slices.filter((s) => s.id === selected)];

  if (total === 0) {
    return <div className="empty-state">No seats to show.</div>;
  }

  return (
    <svg className="pie" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={title}>
      <ellipse cx={CX} cy={CY + DEPTH + 26} rx={R + 22} ry={RY + 14} fill="#e6e6e6" />
      {ordered.map((s) => {
        const pulled = s.id === selected;
        const [ox, oy] = offset(s, pulled);
        const wall = wallPath(s, ox, oy);
        const mid = (s.a0 + s.a1) / 2;
        const lx = CX + ox + R * 0.6 * Math.cos(mid);
        const ly = CY + oy + RY * 0.6 * Math.sin(mid);
        return (
          <g
            key={s.id}
            className={`pie-slice${pulled ? " is-selected" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={s.label}
            aria-pressed={pulled}
            onClick={() => onSelect(s.id)}
            onKeyDown={(e) => onKey(e, s.id)}
          >
            <title>{s.label}</title>
            {pulled && s.share < 1 && (
              <>
                <path d={cutPath(s.a0, ox, oy)} fill={s.side} />
                <path d={cutPath(s.a1, ox, oy)} fill={s.side} />
              </>
            )}
            {wall && <path d={wall} fill={s.side} stroke="#fff" strokeWidth={1.5} />}
            <path d={topPath(s, ox, oy)} fill={s.colour} stroke="#fff" strokeWidth={2.5} />
            {s.share >= 0.05 && (
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="pie-label"
                fill={s.id === "yellow" ? "#3a2c00" : "#fff"}
              >
                {Math.round(s.share * 100)}%
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function ZoneLegend({
  totals,
  selected,
  onSelect,
}: {
  totals: ZoneTotals;
  selected: ZoneId | null;
  onSelect: (id: ZoneId) => void;
}) {
  return (
    <div className="pie-legend">
      <span className="pie-hint">Tap a slice to explore</span>
      {ZONES.map((z) => (
        <button
          key={z.id}
          type="button"
          className="legend-dot"
          aria-pressed={selected === z.id}
          aria-label={`${z.name} (${totals[z.id].seats} seats)`}
          title={z.name}
          onClick={() => onSelect(z.id)}
          style={{ ["--dot" as string]: z.colour }}
        >
          <span />
        </button>
      ))}
    </div>
  );
}
