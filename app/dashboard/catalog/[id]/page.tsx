import { VehicleDetail } from "@/components/dashboard/vehicles";

export default async function CatalogItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VehicleDetail uuid={decodeURIComponent(id)} />;
}
