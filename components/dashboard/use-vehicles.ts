"use client";

import { useQuery } from "convex/react";
import { useMemo } from "react";
import { api } from "@/convex/_generated/api";
import { formatDisplayId } from "@/lib/id";
import type { Vehicle } from "@/lib/vehicles";
import { useProgram } from "./program-provider";

function formatDate(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function useVehicle(uuid: string) {
  const { active, loading } = useProgram();
  const vehicle = useQuery(api.vehicles.get, active ? { programId: active._id, uuid } : "skip");
  if (!active) return loading ? undefined : null;
  return vehicle && vehicle.programId !== active._id ? null : vehicle;
}

export function useAssembly(vehicleUuid: string, assemblyId: string) {
  const { active, loading } = useProgram();
  const assembly = useQuery(
    api.assemblies.get,
    active ? { programId: active._id, vehicleUuid, assemblyId } : "skip",
  );
  if (!active) return loading ? undefined : null;
  return assembly;
}

export function useVehicles() {
  const { active, loading: programLoading } = useProgram();
  const data = useQuery(api.vehicles.list, active ? { programId: active._id } : "skip");

  const rows = useMemo<Vehicle[]>(
    () =>
      (data ?? []).map((row) => ({
        id: row._id,
        uuid: row.uuid,
        reference: formatDisplayId(row.uuid),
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
