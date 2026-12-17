import type { Infer } from "convex/values";
import type { vehicleSpecsValidator } from "@/convex/schema";

export const vehicleCategories = ["Rocket", "Satellite"] as const;
export type VehicleCategory = (typeof vehicleCategories)[number];

export type VehicleSpecs = Infer<typeof vehicleSpecsValidator>;

export const vehicleSpecFields: { key: keyof VehicleSpecs; label: string; unit?: string }[] = [
  { key: "wetMass", label: "Wet mass", unit: "t" },
  { key: "dryMass", label: "Dry mass", unit: "t" },
  { key: "height", label: "Height", unit: "m" },
  { key: "diameter", label: "Diameter", unit: "m" },
  { key: "stages", label: "Stages" },
  { key: "parts", label: "Part count" },
  { key: "deltaV", label: "Delta-v (vacuum)", unit: "m/s" },
  { key: "liftoffThrust", label: "Liftoff thrust", unit: "kN" },
  { key: "liftoffTwr", label: "Liftoff TWR" },
  { key: "cost", label: "Cost", unit: "funds" },
];

export type Vehicle = {
  id: string;
  uuid: string;
  reference: string;
  name: string;
  category: VehicleCategory;
  createdAt: string;
  modifiedAt: string;
};
