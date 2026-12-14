"use client";

import { Download, Search, Upload } from "@carbon/icons-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { exportVehicles, mergeVehicles, vehicles, type Vehicle } from "@/lib/vehicles";
import { DashboardHeading } from "./dashboard-heading";

const storageKey = "logos.vehicles.v1";

function Silhouette({ family }: { family: string }) {
  const boosters = ["Falcon Heavy", "SLS", "Ariane 6", "Atlas V"].includes(family);
  return (
    <svg aria-hidden viewBox="0 0 24 40" className="h-9 w-6 fill-current text-breadcrumb-foreground">
      {family === "Starship" ? (
        <path d="M12 1Q9 4 9 8L7 10V7L9 5Q10 2 12 1Q14 2 15 5L17 7V10L15 8V14L17 18H7L9 14V8ZM8 19H16V36H8ZM7 20H17V22H7ZM9 37H15V39H9Z" />
      ) : (
        <g transform={family === "Electron" ? "translate(3 9) scale(.75)" : undefined}>
          {boosters && <path d="M6 12L8 16V36H4V16ZM18 12L20 16V36H16V16ZM5 37H7L8 39H4ZM17 37H19L20 39H16Z" />}
          <path d="M12 2Q8.5 5 8.5 8V13L10 15H14L15.5 13V8Q15.5 5 12 2ZM9.5 16H14.5V20H9.5ZM9.5 21H14.5V36H9.5ZM10 37H14L15 39H9Z" />
        </g>
      )}
    </svg>
  );
}

function Status({ value }: { value: string }) {
  const color = value.toLowerCase() === "active" ? "bg-emerald-500"
    : value.toLowerCase() === "in development" ? "bg-amber-500" : "bg-muted-foreground";
  return <span className="inline-flex items-center gap-2"><span className={`size-1.5 rounded-full ${color}`} />{value}</span>;
}

export function Vehicles() {
  const [rows, setRows] = useState(vehicles);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setRows(JSON.parse(saved));
    } catch {
      setMessage("Saved vehicles could not be loaded.");
    }
  }, []);

  async function importFile(file: File) {
    let next: Vehicle[];
    try {
      next = mergeVehicles(rows, await file.text());
    } catch {
      setMessage("Check the CSV. Include Vehicle family and Status headers. Organization is optional.");
      return;
    }
    setRows(next);
    setQuery("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMessage("Vehicles updated in this browser.");
    } catch {
      setMessage("Vehicles imported for this session only. Browser storage is unavailable.");
    }
  }

  const search = query.trim().toLowerCase();
  const results = rows.filter(row => Object.values(row).some(value => value.toLowerCase().includes(search)));

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="mr-auto flex items-center gap-2.5">
          <DashboardHeading>Vehicles</DashboardHeading>
          <span className="font-mono text-xs text-muted-foreground">{results.length}</span>
        </div>
        <label className="flex h-8 items-center gap-2 rounded-xs border px-2.5 text-muted-foreground focus-within:border-ring max-sm:order-last max-sm:w-full">
          <Search aria-hidden className="size-4" />
          <input type="search" aria-label="Search vehicles" placeholder="Search vehicles" value={query}
            onChange={event => setQuery(event.target.value)}
            className="w-40 flex-auto bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
        </label>
        <input hidden ref={input} type="file" accept=".csv,text/csv" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }} />
        <Button className="border-border text-foreground" title="Import CSV and update matching families" onClick={() => input.current?.click()}>
          <Upload aria-hidden />Import
        </Button>
        <Button className="border-border text-foreground" title="Export visible vehicles as CSV" disabled={!results.length} onClick={() => exportVehicles(results)}>
          <Download aria-hidden />Export
        </Button>
      </div>
      {message && <p role="status" className="mb-3 text-sm text-breadcrumb-foreground">{message}</p>}
      <DataTable label="Vehicles" rows={results} rowKey={row => row.family} columns={[
        { label: "Vehicle family", key: "family", render: row => (
          <div className="flex items-center gap-3 font-medium"><Silhouette family={row.family} />{row.family}</div>
        ) },
        { label: "Organization", key: "organization", render: row => <span className="text-breadcrumb-foreground">{row.organization || "—"}</span> },
        { label: "Status", key: "status", render: row => <Status value={row.status} /> },
      ]} />
    </section>
  );
}
