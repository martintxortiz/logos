import { encodeDisplayId } from "@/lib/id";

// Preview clock shared with the dashboard until game time comes from KSP.
export const previewGameTime = "1951-01-01T00:00:00";
export const now = Date.parse(previewGameTime + "Z");
const hour = 3_600_000;
export const day = 86_400_000;

export function gameTime(time: number) {
  return new Date(time).toISOString().slice(0, 16).replace("T", " ");
}

const pads = {
  KSC: "Kerbal Space Center",
  Woomerang: "Woomerang",
  Dessert: "Dessert",
  Cove: "Cove",
  Crater: "Crater",
  "Glacier Lake": "Glacier Lake",
  "Mahi Mahi": "Mahi Mahi",
};

export const launchPads = Object.keys(pads);

export const facilityCategories = ["Launch pad", "Runway"] as const;
type FacilityCategory = (typeof facilityCategories)[number];

export type Facility = {
  reference: string;
  name: string;
  category: FacilityCategory;
  createdAt: string;
  site: string;
};

function previewId(seed: number) {
  let state = (seed * 0x9e3779b1) >>> 0;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    bytes[i] = ((t ^ (t >>> 14)) >>> 0) & 0xff;
  }
  return encodeDisplayId(bytes);
}

const initialFacilityDate = previewGameTime.slice(0, 10);

const facilitySeeds: readonly Omit<Facility, "reference" | "createdAt">[] = [
  ...Object.entries(pads).map(([pad, site]) => ({
    name: `${pad} Launch Pad`,
    category: "Launch pad" as const,
    site,
  })),
  { name: "KSC Runway", category: "Runway", site: "Kerbal Space Center" },
  { name: "Island Airfield", category: "Runway", site: "Island Airfield" },
  { name: "Dessert Airfield", category: "Runway", site: "Dessert" },
];

export const infrastructure: Facility[] = facilitySeeds.map((item, index) => ({
  reference: previewId(1001 + index),
  ...item,
  createdAt: initialFacilityDate,
}));

function flight(id: number, name: string, vehicle: string, pad: keyof typeof pads, launchDay: number, launchHour: number) {
  return {
    reference: previewId(id), name, vehicle, pad,
    launch: now + launchDay * day + launchHour * hour,
  };
}

export const operations = [
  flight(1, "SF92-NROL2G5", "Falcon 9", "KSC", 2, 8),
  flight(2, "EL38-ICEYE6A", "Electron", "Glacier Lake", 5, 14),
  flight(3, "AV95-SBIRS6", "Atlas V", "Woomerang", 9, 6),
  flight(4, "VA263-GAL30", "Ariane 6", "Dessert", 14, 18),
  flight(5, "FH12-LUNAR1", "Falcon Heavy", "KSC", 19, 4),
  flight(6, "SF93-SL7G12", "Falcon 9", "Cove", 23, 12),
  flight(7, "NG04-KUIPER2", "New Glenn", "Mahi Mahi", 28, 16),
  flight(8, "AV96-GOESU", "Atlas V", "Crater", 39, 10),
  flight(9, "SS17-IFT9B", "Starship", "KSC", 48, 20),
  flight(10, "VA264-GAL31", "Ariane 6", "Dessert", 56, 6),
  flight(11, "SLS03-ART3", "SLS", "KSC", 71, 13),
  flight(12, "EL39-ICEYE6B", "Electron", "Woomerang", 86, 9),
  // Same day, different time (with OP-001).
  flight(13, "EL40-SYNTH1", "Electron", "Glacier Lake", 2, 19),
  // Same day, exact same launch time (with OP-004).
  flight(14, "SF94-SL7G14", "Falcon 9", "KSC", 14, 18),
  // Four launches on one day (overflow + simultaneous pair with OP-008).
  flight(15, "NG05-KUIPER3", "New Glenn", "Mahi Mahi", 39, 10),
  flight(16, "SF95-TRANSP1", "Falcon 9", "Cove", 39, 14),
  flight(17, "SS18-IFT10A", "Starship", "KSC", 39, 22),
  // Three launches on one day (fills calendar cell without overflow).
  flight(18, "AV97-USSF12", "Atlas V", "Woomerang", 19, 11),
  flight(19, "EL41-CAPEL2", "Electron", "Crater", 19, 20),
  // Next year for multi-year navigation.
  flight(20, "SLS04-ART4", "SLS", "KSC", 380, 12),
];

const facilityNameByRef = new Map(infrastructure.map(row => [row.reference, row.name]));
const operationNameByRef = new Map(operations.map(row => [row.reference, row.name]));

export function facilityName(reference: string) {
  return facilityNameByRef.get(reference) ?? reference;
}

export function operationName(reference: string) {
  return operationNameByRef.get(reference) ?? reference;
}
