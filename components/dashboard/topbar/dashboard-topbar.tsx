"use client";

import Link from "next/link";
import { useParams, useSelectedLayoutSegment } from "next/navigation";
import { Button } from "@/components/ui/button";
import { account, lab, sections } from "@/lib/dashboard-sections";
import { cn } from "@/lib/utils";
import { useVehicles } from "../use-vehicles";
import { AccountMenu } from "./account-menu";
import { NotificationsMenu } from "./notifications-menu";
import { ProgramMenu } from "./program-menu";
import { ServerMenu } from "./server-menu";

const previewGameTime = "1951-01-01T00:00:00";
const [gameDate, gameTime] = previewGameTime.split("T");
const breadcrumbPages = [...sections, account, lab];
const currentPageClassName = "cursor-default truncate px-1 text-breadcrumb-foreground select-none sm:px-2.5";
const breadcrumbLink = "shrink-0 px-1 text-[#126bfe] underline-offset-4 hover:underline sm:px-2.5";

function BreadcrumbSeparator() {
  return <span aria-hidden="true" className="cursor-default select-none">/</span>;
}

function VehicleBreadcrumb({ id }: { id: string }) {
  const { rows } = useVehicles();
  const name = rows.find(row => row.reference === id)?.family ?? id;
  return (
    <>
      <Link href="/dashboard/catalog" className={breadcrumbLink}>Catalog</Link>
      <BreadcrumbSeparator />
      <span aria-current="page" className={currentPageClassName} title={name}>{name}</span>
    </>
  );
}

export function DashboardTopbar() {
  const segment = useSelectedLayoutSegment();
  const { id } = useParams<{ id?: string }>();
  const vehicleId = segment === "catalog" ? id : undefined;
  const page = breadcrumbPages.find(({ slug }) => slug === segment);

  return (
    <header className="flex h-10 items-stretch justify-between border-b">
      <div className="flex min-w-0 items-stretch">
        <div className="grid w-10 shrink-0 place-items-center max-[420px]:hidden">
          <span
            role="img"
            aria-label="Logos"
            className="size-4.5 bg-current text-muted-foreground"
            style={{ mask: "url('/icon.svg') center / contain no-repeat" }}
          />
        </div>
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1 pl-1 text-sm text-muted-foreground sm:gap-2"
        >
          <ProgramMenu />
          <BreadcrumbSeparator />
          {segment === null ? (
            <span aria-current="page" className={currentPageClassName}>
              Dashboard
            </span>
          ) : (
            <div className={cn("hidden items-center gap-2", vehicleId ? "md:flex" : "sm:flex")}>
              <Link href="/dashboard" className={breadcrumbLink}>
                Dashboard
              </Link>
              <BreadcrumbSeparator />
            </div>
          )}
          {vehicleId ? <VehicleBreadcrumb id={vehicleId} /> : page && (
            <span aria-current="page" className={currentPageClassName}>
              {page.label}
            </span>
          )}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 pl-2 pr-1">
        <Button type="button" className={cn("font-normal text-breadcrumb-foreground max-sm:px-1", vehicleId ? "max-[540px]:hidden" : "max-[360px]:hidden")} title="KSP RSS game time preview">
          <time
            dateTime={previewGameTime}
            className="flex flex-col items-end gap-x-2 leading-none tabular-nums sm:flex-row sm:items-center"
          >
            <span>{gameDate}</span>
            <span>{gameTime}</span>
          </time>
        </Button>
        <ServerMenu />
        <NotificationsMenu />
        <AccountMenu current={segment === account.slug} />
      </div>
    </header>
  );
}
