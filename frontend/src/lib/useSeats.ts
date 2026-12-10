"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet } from "./api";
import type { Seat } from "./columns";
import { tidySeat } from "./tidy";

export type SeatsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; seats: Seat[] };

/** Loads every seat. `reload` refetches in place (the current rows stay on screen meanwhile). */
export function useSeats(): { state: SeatsState; reload: () => Promise<void> } {
  const [state, setState] = useState<SeatsState>({ status: "loading" });

  const reload = useCallback(
    () =>
      apiGet<Seat[]>("/api/seats")
        .then((rows) => setState({ status: "ready", seats: rows.map(tidySeat) }))
        .catch((e: Error) => setState({ status: "error", message: e.message })),
    [],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return { state, reload };
}
