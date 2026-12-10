"use client";

import { useEffect, useRef, useState } from "react";
import { apiPost } from "@/lib/api";
import type { Seat } from "@/lib/columns";
import { formatDate } from "@/lib/tidy";
import { ZONES } from "@/lib/zones";

export type ActionKind = "disable" | "nudge" | "restore";

export type ActionResult = {
  action: ActionKind;
  done: number;
  skipped: string[];
  not_found: string[];
  due_on: string | null;
  example_email: { to: string | null; subject: string; body: string } | null;
};

const ELIGIBLE: Record<ActionKind, (s: Seat) => boolean> = {
  disable: (s) => s.action !== "Disabled",
  nudge: (s) => s.action === "Keep",
  restore: (s) => s.action === "Nudged" || s.action === "Disabled",
};

const COPY: Record<
  ActionKind,
  { button: string; confirm: (n: number) => string; check: string; className: string }
> = {
  disable: {
    button: "Remove licences",
    confirm: (n) => `Remove ${n} licence${n === 1 ? "" : "s"}`,
    check: "They will receive an email saying their licence has been recalled. You can restore it later.",
    className: "btn btn-primary",
  },
  nudge: {
    button: "Nudge",
    confirm: (n) => `Nudge ${n} ${n === 1 ? "person" : "people"}`,
    check: "They will receive an email saying their account will be deactivated in 7 days if they don't use it.",
    className: "btn btn-nudge",
  },
  restore: {
    button: "Restore",
    confirm: (n) => `Restore ${n} seat${n === 1 ? "" : "s"}`,
    check: "They will receive an email saying their licence is active again.",
    className: "btn btn-outline",
  },
};

/** A button that opens (on hover, focus or tap) a small panel with a tick box to confirm. */
function ActionButton({
  kind,
  seats,
  onDone,
}: {
  kind: ActionKind;
  seats: Seat[];
  onDone: (r: ActionResult) => void;
}) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const copy = COPY[kind];
  const n = seats.length;

  // Close when clicking elsewhere (touch screens have no "hover out").
  useEffect(() => {
    if (!open || busy) return;
    const dismiss = () => {
      setOpen(false);
      setChecked(false);
      setError(null);
    };
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) dismiss();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy]);

  function close() {
    if (busy) return;
    setOpen(false);
    setChecked(false);
    setError(null);
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const result = await apiPost<ActionResult>("/api/actions", {
        action: kind,
        seat_ids: seats.map((s) => s.seat_id),
      });
      setOpen(false);
      setChecked(false);
      onDone(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="action-wrap"
      ref={wrap}
      onMouseEnter={() => n > 0 && setOpen(true)}
      onMouseLeave={() => !checked && close()}
    >
      <button
        type="button"
        className={copy.className}
        disabled={n === 0}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {copy.button}
        {n > 0 && <span className="badge">{n}</span>}
      </button>
      {open && n > 0 && (
        <div className="action-pop" role="dialog" aria-label={copy.button}>
          <label className="action-check">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>{copy.check}</span>
          </label>
          {error && <p className="action-error">Couldn&apos;t save: {error}</p>}
          <button type="button" className={copy.className} disabled={!checked || busy} onClick={run}>
            {busy ? "Saving…" : copy.confirm(n)} <span aria-hidden>→</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function ZoneQuickFilter({
  selected,
  onPick,
}: {
  selected: string[];
  onPick: (zone: string | null) => void;
}) {
  const only = selected.length === 1 ? selected[0] : null;
  return (
    <div className="zone-quick" role="group" aria-label="Filter by zone">
      {ZONES.map((z) => (
        <button
          key={z.id}
          type="button"
          className="chip zone-chip"
          style={{ ["--zone" as string]: z.colour }}
          aria-pressed={only === z.short}
          onClick={() => onPick(only === z.short ? null : z.short)}
        >
          <span className="zone-dot" aria-hidden />
          Filter by {z.short.toLowerCase()}
        </button>
      ))}
    </div>
  );
}

export function ActionBar({
  zone,
  selected,
  onDone,
}: {
  zone: string | null; // the zone filter, when exactly one zone is picked
  selected: Seat[];
  onDone: (r: ActionResult) => void;
}) {
  const toRestore = selected.filter(ELIGIBLE.restore);
  const showDisable = zone === "Red";
  const showNudge = zone === "Orange";
  const showRestore = toRestore.length > 0;

  if (!showDisable && !showNudge && !showRestore) return null;

  return (
    <div className="action-bar">
      <span className="action-hint">
        {selected.length === 0
          ? "Tick seats in the table, or use the box in the header to select every seat shown."
          : `${selected.length.toLocaleString("en-GB")} selected`}
      </span>
      {showDisable && <ActionButton kind="disable" seats={selected.filter(ELIGIBLE.disable)} onDone={onDone} />}
      {showNudge && <ActionButton kind="nudge" seats={selected.filter(ELIGIBLE.nudge)} onDone={onDone} />}
      {showRestore && <ActionButton kind="restore" seats={toRestore} onDone={onDone} />}
    </div>
  );
}

const DONE_TEXT: Record<ActionKind, string> = {
  disable: "recalled",
  nudge: "nudged",
  restore: "restored",
};

export function ActionReceipt({ result, onClose }: { result: ActionResult; onClose: () => void }) {
  const today = formatDate(new Date().toISOString().slice(0, 10));
  return (
    <div className="receipt" role="status">
      <div className="receipt-head">
        <p>
          <strong>
            {result.done.toLocaleString("en-GB")} seat{result.done === 1 ? "" : "s"} {DONE_TEXT[result.action]}
          </strong>{" "}
          on {today}
          {result.due_on && <> · will be disabled on {formatDate(result.due_on)} if still unused</>}
          {result.skipped.length > 0 && <> · {result.skipped.length} skipped (already done)</>}
        </p>
        <button type="button" className="card-clear" onClick={onClose}>
          Close
        </button>
      </div>
      {result.example_email && (
        <div className="email">
          <p className="email-meta">
            Email recorded for each person (sending isn&apos;t connected yet). Example:
          </p>
          <p className="email-line">
            <span>To</span> {result.example_email.to ?? "(no email)"}
          </p>
          <p className="email-line">
            <span>Subject</span> {result.example_email.subject}
          </p>
          <pre className="email-body">{result.example_email.body}</pre>
        </div>
      )}
    </div>
  );
}
