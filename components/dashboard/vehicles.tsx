"use client";

import { Add, Calendar, Category, ChevronDown, LetterAa, RecentlyViewed } from "@carbon/icons-react";
import { useMutation } from "convex/react";
import { useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { fieldLabelClass, inputClass } from "@/components/ui/menu-styles";
import { Table, type TableColumn } from "@/components/ui/table";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { sectionHref } from "@/lib/dashboard-sections";
import { exportTableCsv } from "@/lib/download-csv";
import { day } from "@/lib/flight-plan";
import { cn } from "@/lib/utils";
import { vehicleCategories, type Vehicle, type VehicleCategory } from "@/lib/vehicles";
import { DashboardHeading } from "./dashboard-heading";
import {
  checkboxFilter, readParamList, referenceColumn, TableActions, TableToolbar,
  updateSearchParams, useHiddenColumns, useUrlQuery, type TableFilterItem,
} from "./table-controls";
import { useVehicles } from "./use-vehicles";

const dateFields = [
  { key: "createdAt", param: "created", label: "Created at", minWidth: 112, icon: Calendar },
  { key: "modifiedAt", param: "modified", label: "Last modified", minWidth: 132, icon: RecentlyViewed },
] as const;
const periods = [7, 30, 90, 365];

function readPeriod(searchParams: ReadonlyURLSearchParams, key: string) {
  const value = Number(searchParams.get(key));
  return periods.includes(value) ? value : 0;
}

const columns: TableColumn<Vehicle>[] = [
  referenceColumn,
  { key: "name", label: "Name", minWidth: 96, icon: <LetterAa aria-hidden />, cell: row => <span className="font-medium">{row.name}</span> },
  { key: "category", label: "Category", minWidth: 104, icon: <Category aria-hidden />, cell: row => row.category },
  ...dateFields.map(({ key, label, minWidth, icon: Icon }) => ({
    key, label, minWidth, icon: <Icon aria-hidden />,
    cell: (row: Vehicle) => <time className="tabular-nums text-breadcrumb-foreground">{row[key]}</time>,
  })),
];

function CreateVehicleForm({ programId, pending, setPending, onCreated, onCancel }: {
  programId: Id<"programs">;
  pending: boolean;
  setPending: (value: boolean) => void;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const createVehicle = useMutation(api.vehicles.create);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<VehicleCategory | "">("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !category) return;
    setError(null);
    setPending(true);
    try {
      await createVehicle({ programId, name: trimmed, category });
      setPending(false);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create vehicle.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3">
      <label htmlFor="new-vehicle-name" className={fieldLabelClass}>
        Name
        <input
          id="new-vehicle-name" name="name" type="text" placeholder="e.g. Starship"
          value={name} onChange={e => setName(e.target.value)}
          maxLength={80} autoFocus required disabled={pending} className={inputClass}
        />
      </label>

      <div className={fieldLabelClass}>
        <label htmlFor="new-vehicle-category">Category</label>
        <DropdownMenu>
          <DropdownMenuTrigger
            id="new-vehicle-category"
            disabled={pending}
            render={<Button type="button" variant="muted" className="h-8 w-full justify-between px-2" />}
          >
            <span className={cn("truncate", !category && "text-muted-foreground")}>
              {category || "Select category"}
            </span>
            <ChevronDown className="size-3.5 text-breadcrumb-foreground" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-(--anchor-width)">
            <DropdownMenuRadioGroup aria-label="Category" value={category} onValueChange={v => setCategory(v as VehicleCategory)}>
              {vehicleCategories.map(item => (
                <DropdownMenuRadioItem key={item} value={item} closeOnClick>{item}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="mt-1 grid grid-cols-2 gap-1.5">
        <Button type="button" variant="muted" disabled={pending} onClick={onCancel} className="w-full">Cancel</Button>
        <Button type="submit" variant="primary" loading={pending} disabled={!name.trim() || !category} className="w-full">Create</Button>
      </div>
    </form>
  );
}

export function Vehicles() {
  const { rows, loading, programId } = useVehicles();
  const searchParams = useSearchParams();
  const [query, setQuery] = useUrlQuery();
  const [hidden, setHidden, visible] = useHiddenColumns(columns);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);

  const selected = useMemo(
    () => readParamList(searchParams, "category").filter((v): v is VehicleCategory => vehicleCategories.includes(v as VehicleCategory)),
    [searchParams],
  );
  const created = readPeriod(searchParams, "created");
  const modified = readPeriod(searchParams, "modified");
  const dates = useMemo(() => ({ createdAt: created, modifiedAt: modified }), [created, modified]);

  const search = query.trim().toLowerCase();
  const results = useMemo(() => {
    const today = Math.floor(Date.now() / day);
    return rows.filter(row =>
      (!selected.length || selected.includes(row.category)) &&
      dateFields.every(({ key }) => {
        if (!dates[key]) return true;
        const age = today - Date.parse(row[key]) / day;
        return age >= 0 && age < dates[key];
      }) &&
      (!search || [row.name, row.reference, row.category].some(value => value.toLowerCase().includes(search))),
    );
  }, [rows, selected, dates, search]);

  const filters: TableFilterItem[] = [
    checkboxFilter("Category", Category, vehicleCategories, selected, next => updateSearchParams({ category: next })),
    ...dateFields.map(({ key, param, label, icon }) => ({
      label, icon, value: dates[key] ? `Last ${dates[key]} days` : "",
      clear: () => updateSearchParams({ [param]: "" }),
      options: (
        <DropdownMenuRadioGroup aria-label={label} value={dates[key]}
          onValueChange={days => updateSearchParams({ [param]: days ? String(days) : "" })}>
          <DropdownMenuRadioItem value={0} closeOnClick>Any time</DropdownMenuRadioItem>
          {periods.map(days => (
            <DropdownMenuRadioItem key={days} value={days} closeOnClick>Last {days} days</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      ),
    })),
  ];

  function handleDialogOpenChange(open: boolean) {
    if (!pending) setCreating(open);
  }

  return (
    <section>
      <DashboardHeading>Catalog</DashboardHeading>
      <TableToolbar
        searchLabel="Search vehicles"
        query={query}
        setQuery={setQuery}
        filters={filters}
        leading={
          <Button type="button" variant="muted" disabled={!programId} onClick={() => setCreating(true)}
            className="max-[540px]:w-8 max-[540px]:px-0" title="New vehicle">
            <Add aria-hidden /><span className="max-[540px]:sr-only">New</span>
          </Button>
        }
        trailing={
          <TableActions columns={columns} hidden={hidden} setHidden={setHidden}
            disabled={!results.length} onExport={() => exportTableCsv("vehicles.csv", columns, results)} />
        }
      />
      <Table
        label="Catalog"
        rows={results}
        columns={visible}
        loading={loading}
        rowKey={row => row.reference}
        rowTitle={row => row.name}
        filterKey={JSON.stringify([search, selected, dates])}
        rowHref={row => sectionHref("catalog", row.reference)}
      />

      <Dialog open={creating} onOpenChange={handleDialogOpenChange}>
        <DialogContent title="New vehicle" closeDisabled={pending}>
          {creating && programId && (
            <CreateVehicleForm
              programId={programId}
              pending={pending}
              setPending={setPending}
              onCancel={() => handleDialogOpenChange(false)}
              onCreated={() => {
                setQuery("");
                updateSearchParams({ category: [], created: "", modified: "" });
                setCreating(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
