"use client";

import { Building, Calendar, Category, Cube, LetterAa, RecentlyViewed } from "@carbon/icons-react";
import { useMutation } from "convex/react";
import { useRouter, useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog, Dialog, DialogContent, useDeleteDialog } from "@/components/ui/dialog";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownSelect } from "@/components/ui/dropdown-menu";
import { fieldLabelClass, inputClass } from "@/components/ui/menu-styles";
import { Table, type TableColumn } from "@/components/ui/table";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { sectionHref } from "@/lib/dashboard-sections";
import { exportTableCsv } from "@/lib/download-csv";
import { day } from "@/lib/flight-plan";
import { formatDisplayId } from "@/lib/id";
import { unassignVehicleMissions } from "@/lib/local-missions";
import { readParamList, updateSearchParams } from "@/lib/url-params";
import { getErrorMessage } from "@/lib/utils";
import { vehicleCategories, type Vehicle, type VehicleCategory } from "@/lib/vehicles";
import { DashboardBackView, DashboardHeading, LoadingView } from "./dashboard-heading";
import { CopyReference, DetailDeleteMenu, SectionTabPanel, SectionTabs } from "./detail-ui";
import { Infrastructure } from "./program-tables";
import { VehicleTables } from "./vehicle-tables";
import {
  checkboxFilter, formatRowTitle, referenceColumn, TableActions, TableToolbar,
  useHiddenColumns, useUrlQuery, type TableFilterItem,
} from "./table-controls";
import { useVehicle, useVehicles } from "./use-vehicles";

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
  onCreated: (uuid: string) => void;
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
      const uuid = await createVehicle({ programId, name: trimmed, category });
      setPending(false);
      onCreated(uuid);
    } catch (err) {
      setError(getErrorMessage(err, "Could not create vehicle."));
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
        <DropdownSelect
          id="new-vehicle-category"
          label="Category"
          options={vehicleCategories}
          value={category}
          placeholder="Select category"
          onChange={setCategory}
          disabled={pending}
        />
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="mt-1 grid grid-cols-2 gap-1.5">
        <Button type="button" variant="muted" disabled={pending} onClick={onCancel} className="w-full">Cancel</Button>
        <Button type="submit" variant="primary" loading={pending} disabled={!name.trim() || !category} className="w-full">Create</Button>
      </div>
    </form>
  );
}

const catalogTabs = [
  { value: "vehicles", label: "Vehicles", icon: Cube },
  { value: "infrastructure", label: "Infrastructure", icon: Building },
] as const;
const catalogResetParams = ["category"] as const;

function VehiclesTable() {
  const router = useRouter();
  const { rows, loading, programId } = useVehicles();
  const searchParams = useSearchParams();
  const [query, setQuery] = useUrlQuery("vehiclesQuery");
  const [hidden, setHidden, visible] = useHiddenColumns(columns, "vehiclesHidden");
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
      (!search || [row.name, row.reference, row.uuid, row.category].some(value => value.toLowerCase().includes(search))),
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
      <TableToolbar
        searchLabel="Search vehicles"
        query={query}
        setQuery={setQuery}
        filters={filters}
        create={{ label: "New vehicle", onClick: () => setCreating(true) }}
        disabled={loading || !programId}
        trailing={
          <TableActions columns={columns} hidden={hidden} setHidden={setHidden}
            disabled={!results.length} onExport={() => exportTableCsv("vehicles.csv", columns, results)} />
        }
      />
      <Table
        label="Vehicles"
        rows={results}
        columns={visible}
        loading={loading}
        emptyMessage={!search && !filters.some(filter => filter.value) ? "No vehicles yet" : undefined}
        rowKey={row => row.uuid}
        rowTitle={row => formatRowTitle(row, visible)}
        filterKey={JSON.stringify([search, selected, dates])}
        rowHref={row => sectionHref("catalog", row.uuid)}
      />

      <Dialog open={creating} onOpenChange={handleDialogOpenChange}>
        <DialogContent title="New vehicle" closeDisabled={pending}>
          {creating && programId && (
            <CreateVehicleForm
              programId={programId}
              pending={pending}
              setPending={setPending}
              onCancel={() => handleDialogOpenChange(false)}
              onCreated={uuid => {
                setCreating(false);
                router.push(sectionHref("catalog", uuid));
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function Catalog() {
  return (
    <section>
      <DashboardHeading>Catalog</DashboardHeading>
      <SectionTabs label="Catalog sections" tabs={catalogTabs} resetParams={catalogResetParams}>
        <SectionTabPanel value="vehicles" className="outline-none">
          <VehiclesTable />
        </SectionTabPanel>
        <SectionTabPanel value="infrastructure" className="outline-none">
          <Infrastructure />
        </SectionTabPanel>
      </SectionTabs>
    </section>
  );
}

export function VehicleDetail({ uuid }: { uuid: string }) {
  const vehicle = useVehicle(uuid);
  const removeVehicle = useMutation(api.vehicles.remove);
  const router = useRouter();
  const { deleting, openDialog, dialogProps } = useDeleteDialog(async () => {
    if (!vehicle) return;
    await removeVehicle({ programId: vehicle.programId, id: vehicle._id });
    try {
      unassignVehicleMissions(vehicle);
    } catch {
      window.alert("Vehicle deleted. Your browser could not clear the vehicle assignment on saved missions. The original missions were kept.");
    }
    router.replace(sectionHref("catalog"));
  }, "Could not delete the vehicle. Try again.");

  if (vehicle === undefined || (vehicle === null && deleting)) return <LoadingView />;
  if (vehicle === null) return <DashboardBackView heading="Vehicle not found" href={sectionHref("catalog")} backLabel="Catalog" />;

  const displayId = formatDisplayId(vehicle.uuid);

  return (
    <section>
      <div className="flex flex-wrap items-center gap-1.5">
        <DashboardHeading><span className="wrap-anywhere">{vehicle.name}</span></DashboardHeading>
        <CopyReference value={displayId} />
        <DetailDeleteMenu label="Delete vehicle" onDelete={openDialog} />
      </div>
      <VehicleTables key={uuid} vehicle={vehicle} />
      <ConfirmDeleteDialog
        {...dialogProps}
        title="Delete vehicle"
        description={
          <>
            Permanently delete <strong>{vehicle.name}</strong> (<code className="text-xs">{displayId}</code>) and its assemblies?
            Missions will be kept with no vehicle assigned.
          </>
        }
      />
    </section>
  );
}
