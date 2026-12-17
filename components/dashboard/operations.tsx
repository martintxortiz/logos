"use client";

import { Api, EventSchedule } from "@carbon/icons-react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { DashboardHeading } from "./dashboard-heading";
import { SectionTabPanel, SectionTabs, useUrlTab } from "./detail-ui";
import { Manifest } from "./manifest";
import { OperationsTable } from "./program-tables";

const operationTabs = [
  { value: "operations", label: "Operations", icon: Api },
  { value: "manifest", label: "Manifest", icon: EventSchedule },
] as const;

export function Operations() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useUrlTab(operationTabs);
  const isCalendar = tab === "manifest" && searchParams.get("view") !== "table";

  return (
    <section className={cn(isCalendar && "flex h-[calc(100dvh-4.5rem)] min-h-[31rem] flex-col")}>
      <DashboardHeading>Operations</DashboardHeading>
      <SectionTabs
        label="Operations sections"
        value={tab}
        tabs={operationTabs}
        className={cn(isCalendar && "flex min-h-0 flex-1 flex-col")}
        onValueChange={setTab}
      >
        <SectionTabPanel value="operations" className="outline-none">
          <OperationsTable />
        </SectionTabPanel>
        <SectionTabPanel value="manifest" className={cn("outline-none", isCalendar && "flex min-h-0 flex-1 flex-col")}>
          <Manifest />
        </SectionTabPanel>
      </SectionTabs>
    </section>
  );
}
