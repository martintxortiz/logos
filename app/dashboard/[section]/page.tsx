import { Suspense, type ComponentType } from "react";
import { notFound, redirect } from "next/navigation";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { Operations } from "@/components/dashboard/operations";
import { ProgramPreferences } from "@/components/dashboard/program-preferences";
import { Catalog } from "@/components/dashboard/vehicles";
import { sections } from "@/lib/dashboard-sections";

const sectionViews: Record<string, ComponentType> = {
  catalog: Catalog,
  operations: Operations,
  "program-preferences": ProgramPreferences,
};

export function generateStaticParams() {
  return sections.map(({ slug }) => ({ section: slug }));
}

export default async function DashboardSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === "overview") redirect("/dashboard");
  if (section === "vehicles") redirect("/dashboard/catalog");
  if (section === "infrastructure") redirect("/dashboard/catalog?tab=infrastructure");
  if (section === "manifest") redirect("/dashboard/operations?tab=manifest");

  const current = sections.find(({ slug }) => slug === section);
  if (!current) notFound();

  const heading = <DashboardHeading>{current.label}</DashboardHeading>;
  const View = sectionViews[section];
  return View ? <Suspense fallback={<section>{heading}</section>}><View /></Suspense> : heading;
}
