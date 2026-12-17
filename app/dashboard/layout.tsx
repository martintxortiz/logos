import { ConnectionProvider } from "@/components/dashboard/connection-provider";
import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation";
import { ProgramProvider } from "@/components/dashboard/program-provider";
import { DashboardTopbar } from "@/components/dashboard/topbar/dashboard-topbar";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider>
      <ProgramProvider>
        <div className="flex h-dvh flex-col overflow-hidden bg-background">
          <DashboardTopbar />
          <div className="flex min-h-0 flex-1">
            <DashboardNavigation />
            <ScrollArea className="min-w-0 flex-1" contentClassName="flex min-h-full flex-col p-4">
              <main className="flex flex-1 flex-col">{children}</main>
            </ScrollArea>
          </div>
        </div>
      </ProgramProvider>
    </ConnectionProvider>
  );
}
