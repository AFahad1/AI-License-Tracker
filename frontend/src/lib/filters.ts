import { COLUMNS, type Column, type ColumnKey, type Seat } from "./columns";
import { displayValue } from "./tidy";

export type DatePresence = "any" | "set" | "blank";

export type FilterValue =
  | { type: "text"; contains: string }
  | { type: "category"; selected: string[] }
  | { type: "boolean"; value: "all" | "yes" | "no" }
  | { type: "number"; min: string; max: string }
  | { type: "date"; from: string; to: string; presence: DatePresence };

export type Filters = Partial<Record<ColumnKey, FilterValue>>;

export function emptyFilter(col: Column): FilterValue {
  switch (col.type) {
    case "text":
      return { type: "text", contains: "" };
    case "category":
      return { type: "category", selected: [] };
    case "boolean":
      return { type: "boolean", value: "all" };
    case "number":
      return { type: "number", min: "", max: "" };
    case "date":
      return { type: "date", from: "", to: "", presence: "any" };
  }
}

export function isActive(f: FilterValue | undefined): boolean {
  if (!f) return false;
  switch (f.type) {
    case "text":
      return f.contains.trim() !== "";
    case "category":
      return f.selected.length > 0;
    case "boolean":
      return f.value !== "all";
    case "number":
      return f.min.trim() !== "" || f.max.trim() !== "";
    case "date":
      return f.from !== "" || f.to !== "" || f.presence !== "any";
  }
}

export function categoryLabel(value: Seat[ColumnKey]): string {
  return value === null || value === undefined || value === "" ? "(Blank)" : String(value);
}

function matches(f: FilterValue, value: Seat[ColumnKey]): boolean {
  switch (f.type) {
    case "text": {
      const needle = f.contains.trim().toLowerCase();
      return !needle || (value !== null && String(value).toLowerCase().includes(needle));
    }
    case "category":
      return f.selected.length === 0 || f.selected.includes(categoryLabel(value));
    case "boolean":
      return f.value === "all" || (f.value === "yes" ? value === true : value === false);
    case "number": {
      if (f.min.trim() === "" && f.max.trim() === "") return true;
      if (value === null || value === undefined) return false;
      const n = Number(value);
      if (f.min.trim() !== "" && n < Number(f.min)) return false;
      if (f.max.trim() !== "" && n > Number(f.max)) return false;
      return true;
    }
    case "date": {
      const v = value === null || value === undefined ? null : String(value);
      if (f.presence === "blank") return v === null;
      if (f.presence === "set" && v === null) return false;
      if ((f.from || f.to) && v === null) return false;
      if (f.from && v! < f.from) return false;
      if (f.to && v! > f.to) return false;
      return true;
    }
  }
}

/** Pre-computed lower-case text of every displayed cell, for the "search everything" box. */
export function searchText(seat: Seat): string {
  return COLUMNS.map((c) => displayValue(c, seat[c.key]) ?? "")
    .join(" ")
    .toLowerCase();
}

export function applyFilters(
  rows: { seat: Seat; text: string }[],
  filters: Filters,
  search: string,
): Seat[] {
  const active = COLUMNS.filter((c) => isActive(filters[c.key]));
  const needle = search.trim().toLowerCase();
  return rows
    .filter(
      (r) =>
        (!needle || r.text.includes(needle)) &&
        active.every((c) => matches(filters[c.key]!, r.seat[c.key])),
    )
    .map((r) => r.seat);
}

export type Sort = { key: ColumnKey; dir: "asc" | "desc" } | null;

export function sortRows(rows: Seat[], sort: Sort): Seat[] {
  if (!sort) return rows;
  const { key, dir } = sort;
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x === y) return 0;
    if (x === null || x === undefined) return 1; // blanks always last
    if (y === null || y === undefined) return -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * sign;
    if (typeof x === "boolean") return (Number(x) - Number(y)) * sign;
    return String(x).localeCompare(String(y), "en", { numeric: true }) * sign;
  });
}
