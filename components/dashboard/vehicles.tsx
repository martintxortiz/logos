"use client";

import { Download, Search, Upload } from "@carbon/icons-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DataTable } from "@/components/ui/data-table";
import { exportVehicles, restoreVehicles, mergeVehicles, vehicles, type Vehicle } from "@/lib/vehicles";
import { DashboardHeading } from "./dashboard-heading";

const actionStyle = "border-0 bg-muted/60 text-foreground hover:bg-muted-active";
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
function dateCell(date: string) {
  return <time dateTime={date} className="text-foreground/80 tabular-nums">{dateFormat.format(new Date(date))}</time>;
}

const storageKey = "logos.vehicles.v1";

export function Vehicles() {
  const [rows, setRows] = useState(vehicles);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const previous = JSON.parse(saved);
        const restored = restoreVehicles(previous);
        setRows(restored);
        if (previous !== restored) localStorage.setItem(storageKey, JSON.stringify(restored));
      }
    } catch {
      setMessage("Saved vehicles could not be loaded.");
    }
  }, []);

  async function importFile(file: File) {
    let next: Vehicle[];
    try {
      next = mergeVehicles(rows, await file.text());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Check the CSV file.");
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
  const results = rows.filter(row => [row.family, row.reference, row.category].some(value => value.toLowerCase().includes(search)));

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-1">
        <div className="mr-auto">
          <DashboardHeading>Vehicles</DashboardHeading>
        </div>
        <Popover>
          <PopoverTrigger
            render={<Button className={actionStyle} />}
            aria-label={search ? `Search vehicles, filtered by ${query}` : "Search vehicles"}
            title={search ? `Filtered by ${query}` : "Search vehicles"}
          >
            <Search aria-hidden />Search
            {search && <span className="size-1.5 rounded-full bg-foreground" />}
          </PopoverTrigger>
          <PopoverContent aria-label="Search vehicles" className="w-56 rounded-xs p-1 ring-0">
            <input autoFocus type="search" aria-label="Search vehicles" placeholder="Search vehicles"
              value={query} onChange={event => setQuery(event.target.value)}
              className="h-8 rounded-xs bg-muted/60 px-2 text-sm outline-none" />
          </PopoverContent>
        </Popover>
        <input hidden ref={input} type="file" accept=".csv,text/csv" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }} />
        <Button className={actionStyle} title="Import CSV and update matching families" onClick={() => input.current?.click()}>
          <Upload aria-hidden />Import
        </Button>
        <Button className={actionStyle} title="Export all matching vehicles as CSV" disabled={!results.length} onClick={() => exportVehicles(results)}>
          <Download aria-hidden />Export
        </Button>
      </div>
      {message && <p role="status" className="mb-3 text-sm text-breadcrumb-foreground">{message}</p>}
      <DataTable label="Vehicles" rows={results} filter={search} rowKey={row => row.reference} columns={[
        { label: "Reference", key: "reference", render: row => <span className="font-mono text-[13px]">{row.reference}</span> },
        { label: "Vehicle family", key: "family", render: row => <span className="font-medium">{row.family}</span> },
        { label: "Category", key: "category" },
        { label: "Created at", key: "createdAt", render: row => dateCell(row.createdAt) },
        { label: "Last modified", key: "modifiedAt", render: row => dateCell(row.modifiedAt) },
        { label: "Revisions", key: "revisions", numeric: true },
      ]} />
    </section>
  );
}
