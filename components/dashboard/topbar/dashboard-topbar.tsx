"use client";

import Link from "next/link";
import { useParams, useSelectedLayoutSegment } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { account, lab, sectionHref, sections } from "@/lib/dashboard-sections";
import { operations, previewGameTime } from "@/lib/flight-plan";
import { cn } from "@/lib/utils";
import { useVehicles } from "../use-vehicles";
import { AccountMenu } from "./account-menu";
import { NotificationsMenu } from "./notifications-menu";
import { ProgramMenu } from "./program-menu";
import { ServerMenu } from "./server-menu";

const [gameDate, gameTime] = previewGameTime.split("T");
const breadcrumbPages = [...sections, account, lab];
const currentPageClassName = "cursor-default truncate px-1 text-breadcrumb-foreground select-none sm:px-2.5";
const breadcrumbLink = "shrink-0 px-1 text-link underline-offset-4 hover:underline sm:px-2.5";

function BreadcrumbSeparator() {
  return <span aria-hidden className="cursor-default select-none">/</span>;
}

function DetailBreadcrumb({ href, parent, name }: { href: string; parent: string; name: string }) {
  return (
    <>
      <Link href={href} className={breadcrumbLink}>{parent}</Link>
      <BreadcrumbSeparator />
      <span aria-current="page" className={currentPageClassName} title={name}>{name}</span>
    </>
  );
}

function VehicleBreadcrumb({ id }: { id: string }) {
  const { rows } = useVehicles();
  const decoded = decodeURIComponent(id);
  const name = rows.find(row => row.reference === decoded)?.family ?? decoded;
  return <DetailBreadcrumb href={sectionHref("catalog")} parent="Catalog" name={name} />;
}

export function DashboardTopbar() {
  const segment = useSelectedLayoutSegment();
  const { id } = useParams<{ id?: string }>();
  const page = breadcrumbPages.find(({ slug }) => slug === segment);
  const isDetail = Boolean(
    id && (segment === "catalog" || segment === "operations" || segment === "infrastructure"),
  );

  function renderBreadcrumb() {
    if (segment === null) {
      return <span aria-current="page" className={currentPageClassName}>Dashboard</span>;
    }
    if (id && segment === "catalog") {
      return <VehicleBreadcrumb id={id} />;
    }
    if (id && segment === "operations") {
      const decoded = decodeURIComponent(id);
      const name = operations.find(row => row.reference === decoded)?.name ?? decoded;
      return <DetailBreadcrumb href={sectionHref("operations")} parent="Operations" name={name} />;
    }
    if (id && segment === "infrastructure") {
      return (
        <DetailBreadcrumb
          href={sectionHref("infrastructure")}
          parent="Infrastructure"
          name={decodeURIComponent(id)}
        />
      );
    }
    return page ? <span aria-current="page" className={currentPageClassName}>{page.label}</span> : null;
  }

  return (
    <header className="flex h-10 items-stretch justify-between border-b">
      <div className="flex min-w-0 items-stretch">
        <div className="grid w-10 shrink-0 place-items-center max-[420px]:hidden">
          <Logo className="size-4.5 text-muted-foreground" />
        </div>
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1 pl-1 text-sm text-muted-foreground sm:gap-2"
        >
          <ProgramMenu />
          <BreadcrumbSeparator />
          {renderBreadcrumb()}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 pl-2 pr-1">
        <Button type="button" className={cn("font-normal text-breadcrumb-foreground max-sm:px-1", isDetail ? "max-[540px]:hidden" : "max-[360px]:hidden")} title="KSP RSS game time preview">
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
