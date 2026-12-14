import Papa from "papaparse";

export type Vehicle = { family: string; organization: string; status: string };

export const vehicles: Vehicle[] = [
  { family: "Starship", organization: "SpaceX", status: "In development" },
  { family: "Falcon 9", organization: "SpaceX", status: "Active" },
  { family: "Falcon Heavy", organization: "SpaceX", status: "Active" },
  { family: "SLS", organization: "NASA", status: "Active" },
  { family: "New Glenn", organization: "Blue Origin", status: "Active" },
  { family: "Electron", organization: "Rocket Lab", status: "Active" },
  { family: "Ariane 6", organization: "ArianeGroup", status: "Active" },
  { family: "Atlas V", organization: "ULA", status: "Active" },
];

export function mergeVehicles(rows: Vehicle[], csv: string) {
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true, delimiter: ",", skipEmptyLines: "greedy",
    transformHeader: header => header.trim().toLowerCase(),
    transform: value => value.trim(),
  });
  if (parsed.errors.length || !parsed.data.length) throw new Error("Invalid CSV");
  const merged = new Map(rows.map(row => [row.family.toLowerCase(), row]));
  for (const row of parsed.data) {
    const family = row["vehicle family"] || row.family;
    if (!family || !row.status) throw new Error("Missing required field");
    const key = family.toLowerCase();
    const organization = row.organization || merged.get(key)?.organization || "";
    merged.set(key, { family, organization, status: row.status });
  }
  return [...merged.values()];
}

export function exportVehicles(rows: Vehicle[]) {
  const csv = Papa.unparse({
    fields: ["Vehicle family", "Organization", "Status"],
    data: rows.map(row => [row.family, row.organization, row.status]),
  }, { escapeFormulae: true });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "vehicles.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
