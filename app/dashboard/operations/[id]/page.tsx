import { DashboardItemView } from "@/components/dashboard/dashboard-heading";

export default async function OperationItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DashboardItemView id={id} section="operations" label="Operations" />;
}
