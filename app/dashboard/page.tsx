import { DashboardHeading } from "./heading";
import { overview } from "./sections";

export default function Dashboard() {
  return <DashboardHeading>{overview.label}</DashboardHeading>;
}
