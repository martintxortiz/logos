import { DashboardItemView } from "@/components/dashboard/dashboard-heading";

export default async function CatalogItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DashboardItemView id={id} section="catalog" label="Catalog" />;
}
