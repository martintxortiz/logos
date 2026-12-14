import {
  Api,
  Box,
  Building,
  Chemistry,
  EventSchedule,
  Microscope,
  ProductionEnvironment,
  StateDefinition,
} from "@carbon/icons-react";

export const overview = { slug: "", label: "Overview", icon: StateDefinition };
export const account = { slug: "account", label: "Account" };
export const lab = { slug: "lab", label: "Lab", icon: Chemistry };

export const sections = [
  { slug: "vehicles", label: "Vehicles", icon: Box },
  { slug: "operations", label: "Operations", icon: Api },
  { slug: "infrastructure", label: "Infrastructure", icon: Building },
  { slug: "manifest", label: "Manifest", icon: EventSchedule },
  { slug: "analysis", label: "Analysis", icon: Microscope },
  { slug: "environments", label: "Environments", icon: ProductionEnvironment },
];
