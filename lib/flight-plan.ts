// Preview clock shared with the dashboard until game time comes from KSP.
export const previewGameTime = "1951-01-01T00:00:00";
export const now = Date.parse(previewGameTime + "Z");
export const hour = 3_600_000;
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

export const infrastructure = [
  ...Object.entries(pads).map(([pad, site]) => ({
    reference: pad + " Launch Pad", site, type: "Launch pad",
  })),
  { reference: "KSC Runway", site: "Kerbal Space Center", type: "Runway" },
  { reference: "Island Airfield", site: "Island Airfield", type: "Runway" },
  { reference: "Dessert Airfield", site: "Dessert", type: "Runway" },
];

function flight(id: number, name: string, vehicle: string, pad: keyof typeof pads, launchDay: number, launchHour: number) {
  return {
    reference: `OP-${String(id).padStart(3, "0")}`, name, vehicle, pad,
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
