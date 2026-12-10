"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COLUMNS, GROUPS, type ColumnKey, type Seat } from "@/lib/columns";
import {
  applyFilters,
  categoryLabel,
  emptyFilter,
  isActive,
  searchText,
  sortRows,
  type Filters,
  type FilterValue,
  type Sort,
} from "@/lib/filters";
import { displayValue, formatDate } from "@/lib/tidy";
import { ZONES } from "@/lib/zones";
import { FilterCard } from "./FilterCard";
import { ActionBar, ActionReceipt, ZoneQuickFilter, type ActionResult } from "./SeatActions";

const ZONE_COLOUR: Record<string, string> = Object.fromEntries(ZONES.map((z) => [z.short, z.colour]));

const PAGE_SIZE = 50;
const number = new Intl.NumberFormat("en-GB");
const money = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function SeatsExplorer({ seats, onChanged }: { seats: Seat[]; onChanged: () => Promise<void> }) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [receipt, setReceipt] = useState<ActionResult | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(1);
  const [panelOpen, setPanelOpen] = useState(false);

  const indexed = useMemo(() => seats.map((seat) => ({ seat, text: searchText(seat) })), [seats]);

  // Values available in each category column, with seat counts.
  const categoryOptions = useMemo(() => {
    const out: Partial<Record<ColumnKey, { label: string; count: number }[]>> = {};
    for (const col of COLUMNS.filter((c) => c.type === "category")) {
      const counts = new Map<string, number>();
      for (const s of seats) {
        const label = categoryLabel(s[col.key]);
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
      out[col.key] = [...counts]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    return out;
  }, [seats]);

  const filtered = useMemo(() => applyFilters(indexed, filters, search), [indexed, filters, search]);
  const sorted = useMemo(() => sortRows(filtered, sort), [filtered, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const activeCount = COLUMNS.filter((c) => isActive(filters[c.key])).length;

  // Selection only ever covers seats that are currently shown.
  const selected = useMemo(() => filtered.filter((s) => selectedIds.has(s.seat_id)), [filtered, selectedIds]);
  const allShownSelected = filtered.length > 0 && selected.length === filtered.length;
  const headerBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headerBox.current) headerBox.current.indeterminate = selected.length > 0 && !allShownSelected;
  }, [selected.length, allShownSelected]);

  const zoneFilter = filters.zone?.type === "category" ? filters.zone.selected : [];
  const singleZone = zoneFilter.length === 1 ? zoneFilter[0] : null;

  function toggleSeat(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllShown() {
    setSelectedIds(allShownSelected ? new Set() : new Set(filtered.map((s) => s.seat_id)));
  }

  function pickZone(zone: string | null) {
    setFilter("zone", zone ? { type: "category", selected: [zone] } : undefined);
    setSelectedIds(new Set());
  }

  async function actionDone(result: ActionResult) {
    setReceipt(result);
    setSelectedIds(new Set());
    await onChanged();
  }

  const stats = useMemo(() => {
    const cost = filtered.reduce((sum, s) => sum + (s.cost_per_month ?? 0), 0);
    return {
      seats: filtered.length,
      cost,
      vendors: new Set(filtered.map((s) => s.vendor)).size,
      teams: new Set(filtered.map((s) => s.team)).size,
    };
  }, [filtered]);

  // Close the mobile filter sheet with Escape.
  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanelOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen]);

  function setFilter(key: ColumnKey, value: FilterValue | undefined) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  function clearAll() {
    setFilters({});
    setSearch("");
    setPage(1);
  }

  function toggleSort(key: ColumnKey) {
    setSort((s) =>
      !s || s.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null,
    );
  }

  return (
    <>
      <section className="stats" aria-label="Totals for the seats shown">
        <Stat value={number.format(stats.seats)} label="Seats shown" />
        <Stat value={money.format(stats.cost)} label="Monthly cost of seats shown" />
        <Stat value={String(stats.vendors)} label="Vendors" />
        <Stat value={String(stats.teams)} label="Teams" />
      </section>

      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search every column…"
          aria-label="Search every column"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <button
          type="button"
          className="btn btn-primary"
          aria-expanded={panelOpen}
          aria-controls="filter-panel"
          onClick={() => setPanelOpen((o) => !o)}
        >
          {panelOpen ? "Hide filters" : "Filters"}
          {activeCount > 0 && <span className="badge">{activeCount}</span>}
          <span aria-hidden>→</span>
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={clearAll}
          disabled={activeCount === 0 && search === ""}
        >
          Clear filters
        </button>
      </div>

      {panelOpen && (
        <section id="filter-panel" className="filter-panel" aria-label="Column filters">
          <div className="sheet-header">
            <span>Filters{activeCount > 0 ? ` (${activeCount})` : ""}</span>
            <button type="button" className="btn btn-primary" onClick={() => setPanelOpen(false)}>
              Show {number.format(filtered.length)} seats →
            </button>
          </div>
          {GROUPS.map((group) => (
            <div key={group}>
              <h2 className="filter-group-title">{group}</h2>
              <div className="filter-grid">
                {COLUMNS.filter((c) => c.group === group).map((col) => (
                  <FilterCard
                    key={col.key}
                    column={col}
                    value={filters[col.key] ?? emptyFilter(col)}
                    options={categoryOptions[col.key]}
                    onChange={(v) => setFilter(col.key, v)}
                    onClear={() => setFilter(col.key, undefined)}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="action-row">
        <ZoneQuickFilter selected={zoneFilter} onPick={pickZone} />
        <ActionBar zone={singleZone} selected={selected} onDone={actionDone} />
      </div>
      {receipt && <ActionReceipt result={receipt} onClose={() => setReceipt(null)} />}

      <p className="result-count" aria-live="polite">
        Showing {number.format(sorted.length)} of {number.format(seats.length)} seats
        {sorted.length > 0 &&
          ` · rows ${number.format((currentPage - 1) * PAGE_SIZE + 1)}–${number.format(
            Math.min(currentPage * PAGE_SIZE, sorted.length),
          )}`}
      </p>

      <div className="table-wrap">
        <table className="seats">
          <thead>
            <tr>
              {COLUMNS.map((col, i) => {
                const dir = sort?.key === col.key ? sort.dir : null;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`${i === 0 ? "sticky-col " : ""}${isActive(filters[col.key]) ? "filtered" : ""}`}
                    aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}
                  >
                    {i === 0 && (
                      <input
                        ref={headerBox}
                        type="checkbox"
                        className="row-check"
                        checked={allShownSelected}
                        onChange={toggleAllShown}
                        aria-label={`Select all ${number.format(filtered.length)} seats shown`}
                        title={`Select all ${number.format(filtered.length)} seats shown`}
                      />
                    )}
                    <button type="button" onClick={() => toggleSort(col.key)}>
                      {col.label}
                      <span className="sort-arrow" aria-hidden>
                        {dir === "asc" ? "↑" : dir === "desc" ? "↓" : ""}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((seat) => (
              <tr
                key={seat.seat_id}
                className={`${selectedIds.has(seat.seat_id) ? "is-selected " : ""}${seat.action === "Disabled" ? "is-disabled" : ""}`}
              >
                {COLUMNS.map((col, i) => {
                  const shown = displayValue(col, seat[col.key]);
                  const blankText = col.key === "full_name" ? "(No name)" : "—";
                  return (
                    <td
                      key={col.key}
                      className={`${i === 0 ? "sticky-col " : ""}${col.type === "number" ? "num" : ""}`}
                    >
                      {i === 0 && (
                        <input
                          type="checkbox"
                          className="row-check"
                          checked={selectedIds.has(seat.seat_id)}
                          onChange={() => toggleSeat(seat.seat_id)}
                          aria-label={`Select ${seat.seat_id}`}
                        />
                      )}
                      {col.key === "zone" && shown ? (
                        <span className="zone-cell">
                          <span className="zone-dot" style={{ ["--zone" as string]: ZONE_COLOUR[shown] }} aria-hidden />
                          {shown}
                        </span>
                      ) : col.key === "action" && shown ? (
                        <span className={`action-cell action-${shown.toLowerCase()}`}>
                          {shown}
                          {seat.action_due_on && (
                            <span className="action-due"> · due {formatDate(seat.action_due_on)}</span>
                          )}
                        </span>
                      ) : shown === null ? (
                        <span className="blank">{blankText}</span>
                      ) : col.type === "boolean" && seat[col.key] === true ? (
                        <span className="yes">{shown}</span>
                      ) : (
                        shown
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {pageRows.length === 0 && (
          <div className="empty-state">No seats match these filters.</div>
        )}
      </div>

      <nav className="pager" aria-label="Pages">
        <button
          type="button"
          className="btn btn-outline"
          disabled={currentPage <= 1}
          onClick={() => setPage(currentPage - 1)}
        >
          ← Previous
        </button>
        <span>
          Page {currentPage} of {pageCount}
        </span>
        <button
          type="button"
          className="btn btn-primary"
          disabled={currentPage >= pageCount}
          onClick={() => setPage(currentPage + 1)}
        >
          Next →
        </button>
      </nav>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
