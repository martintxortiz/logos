import { Suspense } from "react";
import { Manifest } from "@/components/dashboard/manifest";
import { Infrastructure, Operations } from "@/components/dashboard/program-tables";
import { Vehicles } from "@/components/dashboard/vehicles";
import { notFound, redirect } from "next/navigation";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { sections } from "@/lib/dashboard-sections";

export function generateStaticParams() {
  return sections.map(({ slug }) => ({ section: slug }));
}

export default async function DashboardSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === "overview") redirect("/dashboard");
  if (section === "vehicles") redirect("/dashboard/catalog");

  const current = sections.find(({ slug }) => slug === section);

  if (!current) notFound();
  if (section === "catalog") return <Vehicles />;
  if (section === "operations") return <Operations />;
  if (section === "infrastructure") return <Infrastructure />;
  if (section === "manifest") {
    return <Suspense fallback={<DashboardHeading>Manifest</DashboardHeading>}><Manifest /></Suspense>;
  }

  return <DashboardHeading>{current.label}</DashboardHeading>;
}
