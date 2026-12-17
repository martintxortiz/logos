import {
  Api,
  Chemistry,
  Cube,
  Microscope,
  ProductionEnvironment,
  SettingsAdjust,
  StateDefinition,
  Wikis,
} from "@carbon/icons-react";

export const overview = { slug: "", label: "Overview", icon: StateDefinition };
export const account = { slug: "account", label: "Account" };
export const lab = { slug: "lab", label: "Lab", icon: Chemistry };

export const sections = [
  { slug: "catalog", label: "Catalog", icon: Cube },
  { slug: "operations", label: "Operations", icon: Api },
  { slug: "analysis", label: "Analysis", icon: Microscope },
  { slug: "explorer", label: "Explorer", icon: Wikis },
  { slug: "environments", label: "Environments", icon: ProductionEnvironment },
  { slug: "program-preferences", label: "Program Preferences", icon: SettingsAdjust },
];

export function sectionHref(slug: string, id?: string) {
  if (!slug) return "/dashboard";
  return id ? `/dashboard/${slug}/${encodeURIComponent(id)}` : `/dashboard/${slug}`;
}

export function assemblyHref(vehicleId: string, assemblyId: string) {
  return `${sectionHref("catalog", vehicleId)}/assemblies/${encodeURIComponent(assemblyId)}`;
}
