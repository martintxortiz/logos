import { ConnectionProvider } from "./connection";
import { DashboardNavigation } from "./navigation";
import { DashboardTopbar } from "./topbar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider>
      <div className="flex min-h-screen flex-col bg-background">
        <DashboardTopbar />
        <div className="flex flex-1">
          <DashboardNavigation />
          <main className="min-w-0 flex-1 p-4">{children}</main>
        </div>
      </div>
    </ConnectionProvider>
  );
}
