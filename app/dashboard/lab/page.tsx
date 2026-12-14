import { ConnectionSettings } from "@/components/dashboard/connection-settings";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";
import { lab } from "@/lib/dashboard-sections";

export default function Lab() {
  return (
    <div className="flex max-w-sm flex-col gap-4">
      <DashboardHeading>{lab.label}</DashboardHeading>
      <ConnectionSettings />
    </div>
  );
}
