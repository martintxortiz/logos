// Shared client/server types and formatting helpers for assembly engineering specs, parts, and code repo.

export type CraftPartResource = {
  name: string;
  amount: number;
  maxAmount: number;
};

export type CraftEngineData = {
  maxThrust: number;
  minThrust: number;
  thrustPercentage: number;
  ispSl: number;
  ispVac: number;
  throttleable: boolean;
  gimbalRange?: number;
  gimbalLocked?: boolean;
  propellants: { name: string; ratio: number }[];
};

export type CraftResourceSummary = {
  name: string;
  amount: number;
  maxAmount: number;
  density?: number;
  mass: number;
  maxMass: number;
};

type CraftActionBinding = {
  part: string;
  module: string;
  action: string;
  count: number;
};

export type CraftActionGroup = {
  group: string;
  bindings: CraftActionBinding[];
};

export type PartSubsystem =
  | "engine"
  | "tank"
  | "control"
  | "power_comms"
  | "thermal_recovery"
  | "structure";

export type CraftPartEntry = {
  uid?: string;
  persistentId?: string;
  partId: string;
  title: string;
  category: string;
  manufacturer?: string;
  mod?: string;
  pos?: number[];
  rot?: number[];
  isClamp?: boolean;
  isStrut?: boolean;
  subsystem?: PartSubsystem;
  count?: number;
  dryMass?: number;
  wetMass?: number;
  unitDryMass?: number;
  unitWetMass?: number;
  totalDryMass?: number;
  totalWetMass?: number;
  maxTemp?: number;
  crashTolerance?: number;
  bulkhead?: string;
  variant?: string;
  scale?: number;
  autostrut?: boolean;
  rigid?: boolean;
  resources?: CraftPartResource[];
  engine?: CraftEngineData;
  summary?: string;
};

export type CraftStats = {
  craftName?: string;
  craftPersistentId?: string;
  kspVersion?: string;
  editorType?: string;
  description?: string;
  missionFlag?: string;
  vesselType?: string;
  rootPart?: string;
  rootPartTitle?: string;
  rootPersistentId?: string;
  rootPos?: number[];
  hasConfigCache?: boolean;

  parts?: number;
  totalParts?: number;
  uniqueParts?: number;
  launchClamps?: number;
  struts?: number;

  height?: number;
  diameter?: number;
  width?: number;
  length?: number;
  bulkheadProfiles?: string[];

  wetMass?: number;
  dryMass?: number;
  propellantMass?: number;
  maxPropellantMass?: number;
  ablatorMass?: number;

  liftoffThrust?: number;
  liftoffThrustVac?: number;
  engineCount?: number;
  maxGimbalRange?: number;
  throttleableEngines?: number;
  engineSummary?: string;

  crewCapacity?: number;
  minimumCrew?: number;
  commandPods?: number;
  probeCores?: number;
  sasLevel?: number;
  reactionWheelPitch?: number;
  reactionWheelYaw?: number;
  reactionWheelRoll?: number;
  rcsThrusterCount?: number;
  rcsThrust?: number;
  rcsPropellants?: string[];
  controlSurfaces?: number;

  electricCharge?: number;
  electricChargeMax?: number;
  solarPanels?: number;
  solarPeakOutput?: number;
  generatorOutput?: number;
  antennaCount?: number;
  antennaPower?: number;
  relayAntennaCount?: number;
  directAntennaCount?: number;
  internalAntennaCount?: number;

  minMaxTemp?: number;
  minMaxTempPart?: string;
  maxHeatShieldTemp?: number;
  ablatorAmount?: number;
  ablatorMax?: number;
  minCrashTolerance?: number;
  minCrashTolerancePart?: string;
  parachutes?: number;
  landingLegs?: number;
  dockingPorts?: number;
  fairings?: number;
  decouplers?: number;
  scienceExperiments?: number;
  autostrutParts?: number;
  rigidParts?: number;

  resources?: CraftResourceSummary[];
  actionGroups?: CraftActionGroup[];
};

export type AssemblyRepository = {
  url: string;
  owner: string;
  repo: string;
  branch?: string;
  path?: string;
};

const GITHUB_SEGMENT = /^[A-Za-z0-9_.-]+$/;

export function parseGithubRepository(raw: string): AssemblyRepository | null {
  const input = raw.trim();
  if (!input) return null;

  let pathname: string;
  if (/^https?:\/\//i.test(input)) {
    let parsed: URL;
    try {
      parsed = new URL(input);
    } catch {
      return null;
    }
    if (!/^(www\.)?github\.com$/i.test(parsed.hostname)) return null;
    pathname = parsed.pathname;
  } else if (/^(www\.)?github\.com\//i.test(input)) {
    pathname = input.replace(/^(www\.)?github\.com/i, "");
  } else {
    pathname = `/${input}`;
  }

  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/i, "");
  if (!GITHUB_SEGMENT.test(owner) || !GITHUB_SEGMENT.test(repo) || owner === "." || owner === ".." || repo === "." || repo === "..") {
    return null;
  }

  let branch: string | undefined;
  let path: string | undefined;
  if ((parts[2] === "tree" || parts[2] === "blob") && parts[3]) {
    branch = decodeURIComponent(parts[3]);
    if (parts.length > 4) path = parts.slice(4).map(decodeURIComponent).join("/");
  }

  const baseUrl = `https://github.com/${owner}/${repo}`;
  const url = branch ? `${baseUrl}/tree/${encodeURIComponent(branch)}${path ? `/${path}` : ""}` : baseUrl;
  return {
    url,
    owner,
    repo,
    ...(branch ? { branch } : {}),
    ...(path ? { path } : {}),
  };
}

export const ASSEMBLY_STATUSES = ["ACTIVE", "TEST", "GROUNDED", "RETIRED"] as const;
export type AssemblyStatus = (typeof ASSEMBLY_STATUSES)[number];

export const ACTION_GROUP_ORDER = [
  "Stage",
  "Abort",
  "Gear",
  "Brakes",
  "Light",
  "RCS",
  "SAS",
  "Custom01",
  "Custom02",
  "Custom03",
  "Custom04",
  "Custom05",
  "Custom06",
  "Custom07",
  "Custom08",
  "Custom09",
  "Custom10",
] as const;

const numberFormatters = new Map<number, Intl.NumberFormat>();

export function formatNum(value: number | undefined | null, decimals = 2): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return "—";
  let formatter = numberFormatters.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    });
    numberFormatters.set(decimals, formatter);
  }
  return formatter.format(value);
}

export function formatDistancePower(meters: number | undefined | null): string {
  if (meters === undefined || meters === null || !Number.isFinite(meters) || meters <= 0) return "—";
  if (meters >= 1e12) return `${formatNum(meters / 1e12, 2)} Tm`;
  if (meters >= 1e9) return `${formatNum(meters / 1e9, 2)} Gm`;
  if (meters >= 1e6) return `${formatNum(meters / 1e6, 2)} Mm`;
  if (meters >= 1e3) return `${formatNum(meters / 1e3, 1)} km`;
  return `${formatNum(meters, 0)} m`;
}
