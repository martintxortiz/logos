import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { account } from "@/lib/dashboard-sections";

export default function Account() {
  return <DashboardHeading>{account.label}</DashboardHeading>;
}
