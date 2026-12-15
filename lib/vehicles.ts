import Papa from "papaparse";

export const categories = ["Rocket", "Sat", "Spacecraft", "Probe", "Lander"] as const;

export type Vehicle = {
  reference: string;
  family: string;
  category: (typeof categories)[number];
  createdAt: string;
  modifiedAt: string;
  revisions: number;
};

export const vehicles: Vehicle[] = [
  { reference: "VF-001", family: "Starship", category: "Rocket", createdAt: "2026-01-08", modifiedAt: "2026-11-24", revisions: 8 },
  { reference: "VF-002", family: "Falcon 9", category: "Rocket", createdAt: "2026-01-08", modifiedAt: "2026-10-12", revisions: 5 },
  { reference: "VF-003", family: "Falcon Heavy", category: "Rocket", createdAt: "2026-01-12", modifiedAt: "2026-08-03", revisions: 3 },
  { reference: "VF-004", family: "SLS", category: "Rocket", createdAt: "2026-02-04", modifiedAt: "2026-09-11", revisions: 2 },
  { reference: "VF-005", family: "New Glenn", category: "Rocket", createdAt: "2026-02-16", modifiedAt: "2026-11-06", revisions: 4 },
  { reference: "VF-006", family: "Electron", category: "Rocket", createdAt: "2026-03-02", modifiedAt: "2026-07-14", revisions: 2 },
  { reference: "VF-007", family: "Ariane 6", category: "Rocket", createdAt: "2026-03-18", modifiedAt: "2026-06-30", revisions: 1 },
  { reference: "VF-008", family: "Atlas V", category: "Rocket", createdAt: "2026-04-07", modifiedAt: "2026-05-21", revisions: 1 },
];

function date(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value) {
    throw new Error("Use valid dates in YYYY-MM-DD format.");
  }
  return value;
}

export function restoreVehicles(saved: Vehicle[]) {
  if (saved.every(row => row.reference)) return saved;
  // Older browser imports stored family names only.
  return mergeVehicles(vehicles, Papa.unparse(saved.map(({ family }) => ({ family }))));
}

export function mergeVehicles(rows: Vehicle[], csv: string) {
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true, delimiter: ",", skipEmptyLines: "greedy",
    transformHeader: header => header.trim().toLowerCase(),
    transform: value => value.trim(),
  });
  if (parsed.errors.length || !parsed.data.length) throw new Error("Check the CSV headers and rows.");
  return mergeVehicleRows(rows, parsed.data);
}

export function mergeVehicleRows(rows: Vehicle[], incoming: Record<string, string>[]) {
  const merged = new Map(rows.map(row => [row.reference, row]));
  const names = new Map(rows.map(row => [row.family.toLowerCase(), row.reference]));
  const reserved = new Set<string>();
  for (const row of incoming) {
    if (!row.reference) continue;
    const ref = row.reference.toUpperCase();
    if (!/^VF-(?:\d{3}|[1-9]\d{3,})$/.test(ref) || ref === "VF-000" || reserved.has(ref)) {
      throw new Error("Use unique references such as VF-001.");
    }
    reserved.add(ref);
  }

  const today = new Date().toISOString().slice(0, 10);
  let next = 1;
  for (const row of incoming) {
    const family = row["vehicle family"] || row.family;
    if (!family) throw new Error("Include a Vehicle family name in every row.");
    const key = family.toLowerCase();
    const existing = names.get(key);
    let reference = row.reference?.toUpperCase() || existing;
    if (existing && existing !== reference) throw new Error(`${family} already uses ${existing}.`);
    if (!reference) {
      do {
        reference = "VF-" + String(next++).padStart(3, "0");
      } while (merged.has(reference) || reserved.has(reference));
    }

    const prior = merged.get(reference);
    const requestedCategory = row.category || prior?.category || "Rocket";
    const category = categories.find(value => value === requestedCategory);
    if (!category) throw new Error(`Choose a category from ${categories.join(", ")}.`);
    const revisions = Number(row.revisions || prior?.revisions || 0);
    if (!Number.isSafeInteger(revisions) || revisions < 0) throw new Error("Use a nonnegative revision count.");
    const createdAt = date(prior?.createdAt || row["created at"] || today);
    const changed = prior && (prior.family !== family || prior.category !== category || prior.revisions !== revisions);
    const modifiedAt = date(changed ? today : row["last modified"] || prior?.modifiedAt || today);
    if (modifiedAt < createdAt) throw new Error("Last modified cannot be earlier than Created at.");

    if (prior) names.delete(prior.family.toLowerCase());
    names.set(key, reference);
    merged.set(reference, { reference, family, category, createdAt, modifiedAt, revisions });
  }
  return [...merged.values()];
}

export function vehicleCsv(rows: Vehicle[]) {
  return Papa.unparse({
    fields: ["Reference", "Vehicle family", "Category", "Created at", "Last modified", "Revisions"],
    data: rows.map(row => [row.reference, row.family, row.category, row.createdAt, row.modifiedAt, row.revisions]),
  }, { escapeFormulae: true });
}

export function exportVehicles(rows: Vehicle[]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([vehicleCsv(rows)], { type: "text/csv;charset=utf-8" }));
  link.download = "vehicles.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
