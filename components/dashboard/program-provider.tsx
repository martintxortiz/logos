"use client";

import { useQuery } from "convex/react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type Program = {
  _id: Id<"programs">;
  _creationTime: number;
  name: string;
};

const selectionKey = "logos:active-program";

function readSelection() {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(selectionKey);
  } catch {
    return null;
  }
}

const ProgramContext = createContext<{
  programs: Program[] | undefined;
  loading: boolean;
  active: Program | null;
  setSelectedId: (id: Id<"programs"> | null) => void;
} | null>(null);

export function ProgramProvider({ children }: { children: ReactNode }) {
  const programs = useQuery(api.programs.list);
  const [selectedId, select] = useState(readSelection);
  const active = useMemo(
    () => programs?.find((p) => p._id === selectedId) ?? programs?.[0] ?? null,
    [programs, selectedId],
  );

  const setSelectedId = useCallback((id: Id<"programs"> | null) => {
    select(id);
    try {
      if (id) sessionStorage.setItem(selectionKey, id);
      else sessionStorage.removeItem(selectionKey);
    } catch {
      // The in-memory selection still works when storage is disabled.
    }
  }, []);

  const value = useMemo(
    () => ({ programs, loading: programs === undefined, active, setSelectedId }),
    [programs, active, setSelectedId],
  );

  return (
    <ProgramContext.Provider value={value}>
      {children}
    </ProgramContext.Provider>
  );
}

export function useProgram() {
  const context = useContext(ProgramContext);
  if (!context) throw new Error("useProgram must be used within ProgramProvider");
  return context;
}
