import {
  Api,
  Box,
  Building,
  EventSchedule,
  Microscope,
  ProductionEnvironment,
  StateDefinition,
} from "@carbon/icons-react";

export const sections = [
  { slug: "", label: "Overview", icon: StateDefinition },
  { slug: "vehicles", label: "Vehicles", icon: Box },
  { slug: "operations", label: "Operations", icon: Api },
  { slug: "infrastructure", label: "Infrastructure", icon: Building },
  { slug: "manifest", label: "Manifest", icon: EventSchedule },
  { slug: "analysis", label: "Analysis", icon: Microscope },
  { slug: "environments", label: "Environments", icon: ProductionEnvironment },
];
