"use client";

import { useQuery } from "convex/react";
import { useMemo } from "react";
import { api } from "@/convex/_generated/api";
import type { Vehicle } from "@/lib/vehicles";
import { useProgram } from "./program-provider";

function formatDate(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function useVehicles() {
  const { active, loading: programLoading } = useProgram();
  const data = useQuery(api.vehicles.list, active ? { programId: active._id } : "skip");

  const rows = useMemo<Vehicle[]>(
    () =>
      (data ?? []).map((row) => ({
        id: row._id,
        reference: row.reference,
        name: row.name,
        category: row.category,
        createdAt: formatDate(row._creationTime),
        modifiedAt: formatDate(row.modifiedAt),
      })),
    [data],
  );

  return {
    rows,
    loading: programLoading || (active !== null && data === undefined),
    programId: active?._id ?? null,
  };
}
