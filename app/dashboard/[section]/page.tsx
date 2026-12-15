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

  return <DashboardHeading>{current.label}</DashboardHeading>;
}
