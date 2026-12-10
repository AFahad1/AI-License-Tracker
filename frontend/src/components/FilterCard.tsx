"use client";

import type { Column } from "@/lib/columns";
import { isActive, type DatePresence, type FilterValue } from "@/lib/filters";

type Props = {
  column: Column;
  value: FilterValue;
  /** For category columns: every value present in the data, with how many seats have it. */
  options?: { label: string; count: number }[];
  onChange: (next: FilterValue) => void;
  onClear: () => void;
};

export function FilterCard({ column, value, options = [], onChange, onClear }: Props) {
  const active = isActive(value);
  const id = `filter-${column.key}`;

  return (
    <div className={`card${active ? " active" : ""}`}>
      <div className="card-label">
        <label htmlFor={value.type === "category" || value.type === "boolean" ? undefined : id}>
          {column.label}
        </label>
        {active && (
          <button type="button" className="card-clear" onClick={onClear}>
            Clear
          </button>
        )}
      </div>

      <div className="card-body">
        {value.type === "text" && (
          <input
            id={id}
            className="field field-full"
            type="search"
            placeholder="Contains…"
            value={value.contains}
            onChange={(e) => onChange({ ...value, contains: e.target.value })}
          />
        )}

        {value.type === "category" &&
          options.map((o) => {
            const on = value.selected.includes(o.label);
            return (
              <button
                key={o.label}
                type="button"
                className="chip"
                aria-pressed={on}
                onClick={() =>
                  onChange({
                    ...value,
                    selected: on
                      ? value.selected.filter((s) => s !== o.label)
                      : [...value.selected, o.label],
                  })
                }
              >
                {o.label}
                <span className="chip-count">{o.count}</span>
              </button>
            );
          })}

        {value.type === "boolean" &&
          (["all", "yes", "no"] as const).map((v) => (
            <button
              key={v}
              type="button"
              className="chip"
              aria-pressed={value.value === v}
              onClick={() => onChange({ ...value, value: v })}
            >
              {v === "all" ? "All" : v === "yes" ? "Yes" : "No"}
            </button>
          ))}

        {value.type === "number" && (
          <>
            <input
              id={id}
              className="field field-half"
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="Min"
              aria-label={`${column.label} minimum`}
              value={value.min}
              onChange={(e) => onChange({ ...value, min: e.target.value })}
            />
            <input
              className="field field-half"
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="Max"
              aria-label={`${column.label} maximum`}
              value={value.max}
              onChange={(e) => onChange({ ...value, max: e.target.value })}
            />
          </>
        )}

        {value.type === "date" && (
          <>
            <input
              id={id}
              className="field field-half"
              type="date"
              aria-label={`${column.label} from`}
              value={value.from}
              disabled={value.presence === "blank"}
              onChange={(e) => onChange({ ...value, from: e.target.value })}
            />
            <input
              className="field field-half"
              type="date"
              aria-label={`${column.label} to`}
              value={value.to}
              disabled={value.presence === "blank"}
              onChange={(e) => onChange({ ...value, to: e.target.value })}
            />
            <select
              className="field field-full"
              aria-label={`${column.label} blank or set`}
              value={value.presence}
              onChange={(e) =>
                onChange({ ...value, presence: e.target.value as DatePresence })
              }
            >
              <option value="any">Any (including blank)</option>
              <option value="set">Has a date</option>
              <option value="blank">Blank only</option>
            </select>
          </>
        )}
      </div>
    </div>
  );
}
