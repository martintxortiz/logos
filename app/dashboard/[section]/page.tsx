import { CircularDots } from "loading-dev";
import { Suspense, type ComponentType } from "react";
import { notFound, redirect } from "next/navigation";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { Manifest } from "@/components/dashboard/manifest";
import { ProgramPreferences } from "@/components/dashboard/program-preferences";
import { Infrastructure, Operations } from "@/components/dashboard/program-tables";
import { Vehicles } from "@/components/dashboard/vehicles";
import { sections } from "@/lib/dashboard-sections";

const sectionViews: Record<string, ComponentType> = {
  catalog: Vehicles,
  operations: Operations,
  infrastructure: Infrastructure,
  manifest: Manifest,
  "program-preferences": ProgramPreferences,
};

export function generateStaticParams() {
  return sections.map(({ slug }) => ({ section: slug }));
}

export default async function DashboardSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === "overview") redirect("/dashboard");
  if (section === "vehicles") redirect("/dashboard/catalog");

  const current = sections.find(({ slug }) => slug === section);
  if (!current) notFound();

  const heading = <DashboardHeading>{current.label}</DashboardHeading>;
  const fallback = (
    <section>
      {heading}
      <div role="status" aria-label="Loading" className="grid min-h-48 place-items-center text-muted-foreground">
        <CircularDots size={20} className="size-5" />
      </div>
    </section>
  );
  const View = sectionViews[section];
  return View ? <Suspense fallback={fallback}><View /></Suspense> : heading;
}
