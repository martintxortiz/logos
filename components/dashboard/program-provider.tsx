"use client";

import { useQuery } from "convex/react";
import { createContext, useContext, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type Program = {
  _id: Id<"programs">;
  _creationTime: number;
  name: string;
};

const ProgramContext = createContext<{
  programs: Program[] | undefined;
  loading: boolean;
  active: Program | null;
  setSelectedId: (id: Id<"programs"> | null) => void;
} | null>(null);

export function ProgramProvider({ children }: { children: ReactNode }) {
  const programs = useQuery(api.programs.list);
  const [selectedId, setSelectedId] = useState<Id<"programs"> | null>(null);
  const active = programs?.find((p) => p._id === selectedId) ?? programs?.[0] ?? null;

  return (
    <ProgramContext.Provider value={{ programs, loading: programs === undefined, active, setSelectedId }}>
      {children}
    </ProgramContext.Provider>
  );
}

export function useProgram() {
  const context = useContext(ProgramContext);
  if (!context) throw new Error("useProgram must be used within ProgramProvider");
  return context;
}
