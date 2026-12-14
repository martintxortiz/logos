import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { overview } from "@/lib/dashboard-sections";

export default function Dashboard() {
  return <DashboardHeading>{overview.label}</DashboardHeading>;
}
