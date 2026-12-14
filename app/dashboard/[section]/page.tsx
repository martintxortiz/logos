import { notFound, redirect } from "next/navigation";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { sections } from "@/lib/dashboard-sections";

export function generateStaticParams() {
  return sections.map(({ slug }) => ({ section: slug }));
}

export default async function DashboardSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === "overview") redirect("/dashboard");

  const current = sections.find(({ slug }) => slug === section);

  if (!current) notFound();

  return <DashboardHeading>{current.label}</DashboardHeading>;
}
