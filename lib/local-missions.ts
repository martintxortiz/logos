import type { Doc, Id } from "@/convex/_generated/dataModel";
import { formatDisplayId } from "@/lib/id";

type Vehicle = Pick<Doc<"vehicles">, "_id" | "programId" | "uuid">;

export type MissionInput = {
  name: string;
  pad: string;
  date: string;
  assemblyId?: Id<"assemblies"> | null;
};

type LocalMission = MissionInput & {
  reference: string;
  vehicleId: Id<"vehicles"> | null;
};

function programKey(programId: Id<"programs">) {
  return `logos:missions:${programId}`;
}

function readProgramMissions(programId: Id<"programs">): LocalMission[] {
  const rows = JSON.parse(localStorage.getItem(programKey(programId)) ?? "[]");
  if (!Array.isArray(rows)) throw new Error("Unable to read missions.");
  return rows;
}

// Include old per-vehicle missions until the next successful program-level save.
function loadMissions(vehicle: Vehicle) {
  const key = `logos:vehicle-tables:${vehicle.uuid}`;
  const saved = JSON.parse(localStorage.getItem(key) ?? "null");
  const rows = readProgramMissions(vehicle.programId);
  if (Array.isArray(saved?.missions)) {
    for (const row of saved.missions) rows.push({ ...row, vehicleId: vehicle._id });
  }

  function save(next: LocalMission[]) {
    localStorage.setItem(programKey(vehicle.programId), JSON.stringify(next));
    if (!Array.isArray(saved?.missions)) return;
    delete saved.missions;
    if (Object.keys(saved).length) localStorage.setItem(key, JSON.stringify(saved));
    else localStorage.removeItem(key);
  }
  return { rows, save };
}

export function vehicleMissions(vehicle: Vehicle) {
  try {
    return loadMissions(vehicle).rows.filter(row => row.vehicleId === vehicle._id);
  } catch {
    return [];
  }
}

export function addMission(vehicle: Vehicle, entry: MissionInput) {
  const { rows, save } = loadMissions(vehicle);
  const mission = { ...entry, reference: formatDisplayId(crypto.randomUUID()), vehicleId: vehicle._id };
  save([mission, ...rows]);
  return [mission, ...rows.filter(row => row.vehicleId === vehicle._id)];
}

export function unassignVehicleMissions(vehicle: Vehicle) {
  const { rows, save } = loadMissions(vehicle);
  if (!rows.some(row => row.vehicleId === vehicle._id)) return;
  const next = rows.map(row => row.vehicleId === vehicle._id
    ? { ...row, vehicleId: null, assemblyId: null }
    : row);
  save(next);
}

export function unassignAssemblyMissions(vehicle: Vehicle, assemblyId: Id<"assemblies">) {
  const { rows, save } = loadMissions(vehicle);
  if (!rows.some(row => row.vehicleId === vehicle._id && row.assemblyId === assemblyId)) return;
  const next = rows.map(row => row.vehicleId === vehicle._id && row.assemblyId === assemblyId
    ? { ...row, assemblyId: null }
    : row);
  save(next);
}
