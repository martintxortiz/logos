import { DashboardBackView } from "@/components/dashboard/dashboard-heading";
import { sectionHref } from "@/lib/dashboard-sections";
import { facilityName } from "@/lib/flight-plan";

export default async function InfrastructureItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <DashboardBackView
      heading={facilityName(decodeURIComponent(id))}
      href={`${sectionHref("catalog")}?tab=infrastructure`}
      backLabel="Infrastructure"
    />
  );
}
