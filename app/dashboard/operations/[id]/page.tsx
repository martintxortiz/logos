import { DashboardBackView } from "@/components/dashboard/dashboard-heading";
import { sectionHref } from "@/lib/dashboard-sections";
import { operationName } from "@/lib/flight-plan";

export default async function OperationItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <DashboardBackView
      heading={operationName(decodeURIComponent(id))}
      href={sectionHref("operations")}
      backLabel="Operations"
    />
  );
}
