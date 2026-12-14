import { notFound, redirect } from "next/navigation";
import { sections } from "../sections";

export function generateStaticParams() {
  return sections.filter(({ slug }) => slug).map(({ slug }) => ({ section: slug }));
}

export default async function DashboardSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === "overview") redirect("/dashboard");

  const current = sections.find(({ slug }) => slug === section);

  if (!current) notFound();

  return <h1 className="text-xl font-semibold">{current.label}</h1>;
}
