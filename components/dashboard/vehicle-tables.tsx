import { Assembly, Building, Calendar, CheckmarkOutline, Document, Download, LetterAa, RecentlyViewed } from "@carbon/icons-react";
import { usePaginatedQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownSelect } from "@/components/ui/dropdown-menu";
import { fieldLabelClass, inputClass } from "@/components/ui/menu-styles";
import type { TableColumn } from "@/components/ui/table";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { ASSEMBLY_STATUSES } from "@/lib/assembly-specs";
import { assemblyHref } from "@/lib/dashboard-sections";
import { launchPads, previewGameTime } from "@/lib/flight-plan";
import { formatDisplayId } from "@/lib/id";
import { addMission, vehicleMissions, type MissionInput } from "@/lib/local-missions";
import { updateSearchParams } from "@/lib/url-params";
import { AssemblyImportDialog } from "./assembly-import-dialog";
import { AssemblyStatusBadge } from "./dashboard-heading";
import { SectionTabPanel, SectionTabs } from "./detail-ui";
import { operationColumns, ProgramTable, type OperationRow } from "./program-tables";
import { referenceColumn } from "./table-controls";

const vehicleTabs = [
  { value: "assemblies", label: "Assemblies", icon: Assembly },
  { value: "missions", label: "Missions", icon: Calendar },
] as const;

type AssemblyRow = Pick<Doc<"assemblies">, "_id" | "name" | "status"> & {
  slug: string;
  reference: string;
  craft: string;
  craftUrl: string | null;
  createdAt: string;
  modifiedAt: string;
};
type Mission = OperationRow & { assembly: string };

const assemblyFilters = [{ key: "status", label: "Status", icon: CheckmarkOutline, options: ASSEMBLY_STATUSES }] as const;
const missionFilters = [
  { key: "assembly", label: "Assembly", icon: Assembly },
  { key: "pad", label: "Launch pad", icon: Building },
] as const;

const assemblyColumns: TableColumn<AssemblyRow>[] = [
  referenceColumn,
  {
    key: "name", label: "Name", minWidth: 140, icon: <LetterAa aria-hidden />,
    cell: row => <span className="font-medium">{row.name}</span>,
  },
  {
    key: "status", label: "Status", minWidth: 104, icon: <CheckmarkOutline aria-hidden />,
    cell: row => <AssemblyStatusBadge status={row.status} />,
  },
  {
    key: "craft", label: "Craft", minWidth: 148, icon: <Document aria-hidden />,
    cell: row => row.craftUrl ? (
      <a
        href={row.craftUrl}
        download={row.craft}
        title={`Download ${row.craft}`}
        className="relative z-10 inline-flex max-w-full items-center gap-1.5 font-mono text-xs text-breadcrumb-foreground hover:text-foreground hover:underline"
      >
        <Download aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">{row.craft}</span>
      </a>
    ) : (
      <span className="text-muted-foreground">—</span>
    ),
  },
  {
    key: "createdAt", label: "Created at", minWidth: 140, icon: <Calendar aria-hidden />,
    cell: row => <time className="tabular-nums text-breadcrumb-foreground">{row.createdAt}</time>,
  },
  {
    key: "modifiedAt", label: "Last modified at", minWidth: 148, icon: <RecentlyViewed aria-hidden />,
    cell: row => <time className="tabular-nums text-breadcrumb-foreground">{row.modifiedAt}</time>,
  },
];

const missionColumns: TableColumn<Mission>[] = operationColumns.map(column => {
  if (column.key === "vehicle") return {
    key: "assembly", label: "Assembly", minWidth: 140, icon: <Assembly aria-hidden />,
    cell: row => row.assembly,
  };
  return column.key === "name" ? { ...column, label: "Mission" } : column;
});

function NewMissionForm({ assemblies, error, onCancel, onCreate }: {
  assemblies: AssemblyRow[];
  error: string | null;
  onCancel: () => void;
  onCreate: (entry: MissionInput) => void;
}) {
  const [name, setName] = useState("");
  const [assembly, setAssembly] = useState("Unassigned");
  const [pad, setPad] = useState(launchPads[0]);
  const assemblyOptions = assemblies.map(row => `${row.reference.slice(0, 11)} · ${row.name}`);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    const data = new FormData(event.currentTarget);
    const assemblyId = assemblies[assemblyOptions.indexOf(assembly)]?._id;
    onCreate({ name: name.trim(), assemblyId, pad, date: String(data.get("date")).replace("T", " ") });
  }

  return (
    <form className="grid min-w-0 gap-3" onSubmit={submit}>
      <label className={fieldLabelClass}>
        Name
        <input autoFocus required value={name} onChange={event => setName(event.target.value)}
          maxLength={80} className={inputClass} />
      </label>
      <div className={fieldLabelClass}>
        <label htmlFor="new-mission-assembly">Assembly</label>
        <DropdownSelect id="new-mission-assembly" label="Assembly" options={["Unassigned", ...assemblyOptions]} value={assembly} onChange={setAssembly} />
      </div>
      <div className={fieldLabelClass}>
        <label htmlFor="new-mission-pad">Launch pad</label>
        <DropdownSelect id="new-mission-pad" label="Launch pad" options={launchPads} value={pad} onChange={setPad} />
      </div>
      <label className={fieldLabelClass}>
        Launch UT
        <input name="date" type="datetime-local" required defaultValue={previewGameTime} className={inputClass} />
      </label>
      <p className="text-xs text-muted-foreground">Saved in this browser only.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-2 gap-1.5">
        <Button type="button" variant="muted" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={!name.trim()}>Create</Button>
      </div>
    </form>
  );
}

function formatTimestamp(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 19).replace("T", " ");
}

function useAssemblies(programId: Id<"programs">, vehicleId: Id<"vehicles">) {
  const { results, status, loadMore } = usePaginatedQuery(api.assemblies.list, { programId, vehicleId }, { initialNumItems: 100 });
  // The shared table searches, sorts and exports across the entire vehicle.
  useEffect(() => {
    if (status === "CanLoadMore") loadMore(100);
  }, [status, loadMore]);
  const assemblies = useMemo<AssemblyRow[]>(
    () =>
      results.map(row => ({
        _id: row._id,
        slug: row.uuid ?? row._id,
        reference: row.uuid ? formatDisplayId(row.uuid) : row._id,
        name: row.name,
        status: row.status,
        craft: row.craftFileName ?? "—",
        craftUrl: row.craftUrl,
        createdAt: formatTimestamp(row._creationTime),
        modifiedAt: formatTimestamp(row.modifiedAt),
      })),
    [results],
  );
  return { assemblies, loading: status !== "Exhausted" };
}

export function VehicleTables({ vehicle }: { vehicle: Pick<Doc<"vehicles">, "_id" | "programId" | "uuid" | "name"> }) {
  const { assemblies, loading } = useAssemblies(vehicle.programId, vehicle._id);
  const [added, setAdded] = useState(() => vehicleMissions(vehicle));
  const [importingAssembly, setImportingAssembly] = useState(false);
  const [creatingMission, setCreatingMission] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const existingNames = useMemo(() => assemblies.map(row => row.name), [assemblies]);
  const missions = useMemo<Mission[]>(() => {
    const names = new Map(assemblies.map(row => [row._id, row.name]));
    return added.flatMap(row => {
      const assembly = row.assemblyId ? names.get(row.assemblyId) : "Unassigned";
      return assembly ? [{ ...row, reference: formatDisplayId(row.reference), vehicle: vehicle.name, assembly }] : [];
    });
  }, [added, assemblies, vehicle.name]);

  function closeMission() {
    setCreatingMission(false);
    setError(null);
  }

  function createMission(entry: MissionInput) {
    try {
      setAdded(addMission(vehicle, entry));
    } catch {
      setError("Could not save this mission in your browser. Check your storage settings and try again.");
      return;
    }
    updateSearchParams({ missionsQuery: "", assembly: "", pad: "", page: "", sort: "", dir: "" });
    closeMission();
  }

  return (
    <>
      <SectionTabs label="Vehicle details" tabs={vehicleTabs}>
        <SectionTabPanel value="assemblies" className="outline-none">
          <ProgramTable label="Assemblies" columns={assemblyColumns} rows={assemblies} loading={loading}
            rowHref={row => assemblyHref(vehicle.uuid, row.slug)}
            create={{ label: "Import .craft", onClick: () => setImportingAssembly(true) }}
            filterFields={assemblyFilters} />
        </SectionTabPanel>
        <SectionTabPanel value="missions" className="outline-none">
          <ProgramTable label="Missions" columns={missionColumns} rows={missions} loading={loading}
            create={{ label: "New mission", onClick: () => setCreatingMission(true) }}
            filterFields={missionFilters} />
        </SectionTabPanel>
      </SectionTabs>

      <AssemblyImportDialog
        open={importingAssembly}
        onOpenChange={setImportingAssembly}
        programId={vehicle.programId}
        vehicleId={vehicle._id}
        existingNames={existingNames}
        onImported={() => updateSearchParams({ assembliesQuery: "", status: "", page: "", sort: "", dir: "" })}
      />

      <Dialog open={creatingMission} onOpenChange={open => { if (!open) closeMission(); }}>
        {creatingMission && (
          <DialogContent title="New mission" className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <NewMissionForm assemblies={assemblies} onCancel={closeMission} onCreate={createMission} error={error} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
