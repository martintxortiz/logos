import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const vehicleCategoryValidator = v.union(
  v.literal("Rocket"),
  v.literal("Satellite"),
);

export const assemblyStatusValidator = v.union(
  v.literal("ACTIVE"),
  v.literal("TEST"),
  v.literal("GROUNDED"),
  v.literal("RETIRED"),
);

const craftStageSummaryValidator = v.object({
  stage: v.number(),
  label: v.string(),
  engines: v.array(v.string()),
  engineCount: v.number(),
  thrustSl: v.number(),
  thrustVac: v.number(),
  ispSl: v.number(),
  ispVac: v.number(),
  startMass: v.number(),
  endMass: v.number(),
  propMass: v.number(),
  deltaVVac: v.number(),
  deltaVSl: v.number(),
  twrSl: v.number(),
  twrVac: v.number(),
  endTwrVac: v.number(),
  burnTime: v.number(),
  events: v.array(v.string()),
});

const craftResourceSummaryValidator = v.object({
  name: v.string(),
  amount: v.number(),
  maxAmount: v.number(),
  density: v.optional(v.number()),
  mass: v.number(),
  maxMass: v.number(),
  cost: v.optional(v.number()),
});

const craftActionGroupValidator = v.object({
  group: v.string(),
  bindings: v.array(
    v.object({
      part: v.string(),
      module: v.string(),
      action: v.string(),
      count: v.number(),
    }),
  ),
});

export const craftStatsValidator = v.object({
  craftName: v.optional(v.string()),
  craftPersistentId: v.optional(v.string()),
  kspVersion: v.optional(v.string()),
  editorType: v.optional(v.string()),
  description: v.optional(v.string()),
  missionFlag: v.optional(v.string()),
  vesselType: v.optional(v.string()),
  rootPart: v.optional(v.string()),
  rootPartTitle: v.optional(v.string()),
  rootPersistentId: v.optional(v.string()),
  rootPos: v.optional(v.array(v.number())),
  hasConfigCache: v.optional(v.boolean()),

  parts: v.optional(v.number()),
  totalParts: v.optional(v.number()),
  uniqueParts: v.optional(v.number()),
  launchClamps: v.optional(v.number()),
  struts: v.optional(v.number()),
  stages: v.optional(v.number()),

  height: v.optional(v.number()),
  diameter: v.optional(v.number()),
  width: v.optional(v.number()),
  length: v.optional(v.number()),
  finenessRatio: v.optional(v.number()),
  bulkheadProfiles: v.optional(v.array(v.string())),
  wetComHeight: v.optional(v.number()),
  dryComHeight: v.optional(v.number()),
  comShift: v.optional(v.number()),

  wetMass: v.optional(v.number()),
  dryMass: v.optional(v.number()),
  propellantMass: v.optional(v.number()),
  maxPropellantMass: v.optional(v.number()),
  propellantMassFraction: v.optional(v.number()),
  massRatio: v.optional(v.number()),
  ablatorMass: v.optional(v.number()),
  totalCost: v.optional(v.number()),
  dryCost: v.optional(v.number()),
  propellantCost: v.optional(v.number()),

  liftoffThrust: v.optional(v.number()),
  liftoffThrustVac: v.optional(v.number()),
  liftoffTwr: v.optional(v.number()),
  liftoffTwrVac: v.optional(v.number()),
  burnoutTwrVac: v.optional(v.number()),
  liftoffIspSl: v.optional(v.number()),
  liftoffIspVac: v.optional(v.number()),
  totalDeltaVVac: v.optional(v.number()),
  totalDeltaVSl: v.optional(v.number()),
  totalBurnTime: v.optional(v.number()),
  engineCount: v.optional(v.number()),
  maxGimbalRange: v.optional(v.number()),
  throttleableEngines: v.optional(v.number()),
  engineSummary: v.optional(v.string()),

  crewCapacity: v.optional(v.number()),
  minimumCrew: v.optional(v.number()),
  commandPods: v.optional(v.number()),
  probeCores: v.optional(v.number()),
  sasLevel: v.optional(v.number()),
  reactionWheelPitch: v.optional(v.number()),
  reactionWheelYaw: v.optional(v.number()),
  reactionWheelRoll: v.optional(v.number()),
  rcsThrusterCount: v.optional(v.number()),
  rcsThrust: v.optional(v.number()),
  rcsPropellants: v.optional(v.array(v.string())),
  controlSurfaces: v.optional(v.number()),

  electricCharge: v.optional(v.number()),
  electricChargeMax: v.optional(v.number()),
  solarPanels: v.optional(v.number()),
  solarPeakOutput: v.optional(v.number()),
  generatorOutput: v.optional(v.number()),
  antennaCount: v.optional(v.number()),
  antennaPower: v.optional(v.number()),
  relayAntennaCount: v.optional(v.number()),
  directAntennaCount: v.optional(v.number()),
  internalAntennaCount: v.optional(v.number()),

  minMaxTemp: v.optional(v.number()),
  minMaxTempPart: v.optional(v.string()),
  maxHeatShieldTemp: v.optional(v.number()),
  ablatorAmount: v.optional(v.number()),
  ablatorMax: v.optional(v.number()),
  minCrashTolerance: v.optional(v.number()),
  minCrashTolerancePart: v.optional(v.string()),
  parachutes: v.optional(v.number()),
  landingLegs: v.optional(v.number()),
  dockingPorts: v.optional(v.number()),
  fairings: v.optional(v.number()),
  decouplers: v.optional(v.number()),
  scienceExperiments: v.optional(v.number()),
  autostrutParts: v.optional(v.number()),
  rigidParts: v.optional(v.number()),

  stageList: v.optional(v.array(craftStageSummaryValidator)),
  resources: v.optional(v.array(craftResourceSummaryValidator)),
  actionGroups: v.optional(v.array(craftActionGroupValidator)),
});

export const craftPartValidator = v.object({
  uid: v.optional(v.string()),
  persistentId: v.optional(v.string()),
  partId: v.string(),
  title: v.string(),
  category: v.string(),
  manufacturer: v.optional(v.string()),
  mod: v.optional(v.string()),
  pos: v.optional(v.array(v.number())),
  rot: v.optional(v.array(v.number())),
  stage: v.optional(v.number()),
  isClamp: v.optional(v.boolean()),
  isStrut: v.optional(v.boolean()),
  subsystem: v.optional(
    v.union(
      v.literal("engine"),
      v.literal("tank"),
      v.literal("control"),
      v.literal("power_comms"),
      v.literal("thermal_recovery"),
      v.literal("structure"),
    ),
  ),
  count: v.optional(v.number()),
  dryMass: v.optional(v.number()),
  wetMass: v.optional(v.number()),
  unitDryMass: v.optional(v.number()),
  unitWetMass: v.optional(v.number()),
  totalDryMass: v.optional(v.number()),
  totalWetMass: v.optional(v.number()),
  unitCost: v.optional(v.number()),
  totalCost: v.optional(v.number()),
  maxTemp: v.optional(v.number()),
  crashTolerance: v.optional(v.number()),
  bulkhead: v.optional(v.string()),
  variant: v.optional(v.string()),
  scale: v.optional(v.number()),
  autostrut: v.optional(v.boolean()),
  rigid: v.optional(v.boolean()),
  autostrutCount: v.optional(v.number()),
  rigidCount: v.optional(v.number()),
  resources: v.optional(
    v.array(
      v.object({
        name: v.string(),
        amount: v.number(),
        maxAmount: v.number(),
      }),
    ),
  ),
  engine: v.optional(
    v.object({
      maxThrust: v.number(),
      minThrust: v.number(),
      thrustPercentage: v.number(),
      ispSl: v.number(),
      ispVac: v.number(),
      throttleable: v.boolean(),
      gimbalRange: v.optional(v.number()),
      gimbalLocked: v.optional(v.boolean()),
      propellants: v.array(v.object({ name: v.string(), ratio: v.number() })),
    }),
  ),
  summary: v.optional(v.string()),
});

export const assemblySpecsValidator = v.object({
  partLabels: v.optional(
    v.array(
      v.object({
        uid: v.string(),
        label: v.string(),
      }),
    ),
  ),
  notes: v.optional(v.string()),
  designation: v.optional(v.string()),
  missionRole: v.optional(v.string()),
  targetOrbit: v.optional(v.string()),
  referenceBody: v.optional(v.string()),
  launchSite: v.optional(v.string()),
  payloadLeo: v.optional(v.number()),
  payloadGto: v.optional(v.number()),
  payloadMass: v.optional(v.number()),
  recoveryMode: v.optional(v.string()),

  height: v.optional(v.number()),
  diameter: v.optional(v.number()),
  maxSpan: v.optional(v.number()),
  fairingDiameter: v.optional(v.number()),
  fairingEnvelope: v.optional(v.string()),
  stages: v.optional(v.number()),

  wetMass: v.optional(v.number()),
  dryMass: v.optional(v.number()),
  totalCost: v.optional(v.number()),

  targetDeltaV: v.optional(v.number()),
  deltaVVac: v.optional(v.number()),
  deltaVSl: v.optional(v.number()),
  liftoffThrustSl: v.optional(v.number()),
  liftoffThrustVac: v.optional(v.number()),
  engineLayout: v.optional(v.string()),
  propellantMix: v.optional(v.string()),

  aeroSurfacesNote: v.optional(v.string()),
  avionicsNote: v.optional(v.string()),
  powerBudgetNote: v.optional(v.string()),
  commsNote: v.optional(v.string()),
  thermalStructuralNote: v.optional(v.string()),

  ignitionSequence: v.optional(v.string()),
  pitchoverProfile: v.optional(v.string()),
  maxQConstraint: v.optional(v.string()),
  mecoTarget: v.optional(v.string()),
  stageSeparationNote: v.optional(v.string()),
  fairingJettisonCondition: v.optional(v.string()),
  secoTarget: v.optional(v.string()),
  recoveryProfile: v.optional(v.string()),
  abortModes: v.optional(v.string()),
  engineeringNotes: v.optional(v.string()),

  actionGroupNotes: v.optional(
    v.array(
      v.object({
        group: v.string(),
        label: v.string(),
      }),
    ),
  ),
  customFields: v.optional(
    v.array(
      v.object({
        id: v.string(),
        key: v.string(),
        value: v.string(),
        unit: v.optional(v.string()),
      }),
    ),
  ),
});

const scriptLanguageValidator = v.union(
  v.literal("python"),
  v.literal("kos"),
  v.literal("typescript"),
  v.literal("json"),
  v.literal("yaml"),
  v.literal("text"),
);

export const assemblyScriptValidator = v.object({
  id: v.string(),
  name: v.string(),
  language: scriptLanguageValidator,
  content: v.string(),
  updatedAt: v.number(),
});

export const assemblyRepositoryValidator = v.object({
  url: v.string(),
  owner: v.string(),
  repo: v.string(),
  branch: v.optional(v.string()),
  path: v.optional(v.string()),
});

export const assemblyFields = {
  vehicleId: v.id("vehicles"),
  uuid: v.optional(v.string()),
  number: v.optional(v.number()), // Legacy assembly sequence.
  name: v.string(),
  nameKey: v.string(),
  status: assemblyStatusValidator,
  craftStorageId: v.optional(v.id("_storage")),
  craftFileName: v.optional(v.string()),
  craftSizeBytes: v.optional(v.number()),
  schematicStorageId: v.optional(v.id("_storage")),
  craftStats: v.optional(craftStatsValidator),
  craftParts: v.optional(v.array(craftPartValidator)),
  specs: v.optional(assemblySpecsValidator),
  scripts: v.optional(v.array(assemblyScriptValidator)),
  repository: v.optional(assemblyRepositoryValidator),
  modifiedAt: v.number(),
};

export const vehicleSpecsValidator = v.object({
  wetMass: v.optional(v.number()),
  dryMass: v.optional(v.number()),
  height: v.optional(v.number()),
  diameter: v.optional(v.number()),
  stages: v.optional(v.number()),
  parts: v.optional(v.number()),
  deltaV: v.optional(v.number()),
  liftoffThrust: v.optional(v.number()),
  liftoffTwr: v.optional(v.number()),
  cost: v.optional(v.number()),
});

export const vehicleFields = {
  programId: v.id("programs"),
  uuid: v.string(),
  reference: v.optional(v.string()), // Legacy four-character reference.
  name: v.string(),
  category: vehicleCategoryValidator,
  specs: v.optional(vehicleSpecsValidator),
  modifiedAt: v.number(),
};

export default defineSchema({
  users: defineTable({
    username: v.string(),
    passwordHash: v.string(),
  }).index("by_username", ["username"]),
  programs: defineTable({
    userId: v.id("users"),
    name: v.string(),
  }).index("by_user", ["userId"]),
  assemblies: defineTable(assemblyFields)
    .index("by_vehicle", ["vehicleId"])
    .index("by_uuid", ["uuid"])
    .index("by_vehicle_name", ["vehicleId", "nameKey"]),
  vehicles: defineTable(vehicleFields)
    .index("by_program", ["programId"])
    .index("by_uuid", ["uuid"]),
});
