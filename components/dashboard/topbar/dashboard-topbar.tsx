"use client";

import Link from "next/link";
import { useParams, useSelectedLayoutSegment } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { account, lab, sectionHref, sections } from "@/lib/dashboard-sections";
import { facilityName, operationName, previewGameTime } from "@/lib/flight-plan";
import { cn } from "@/lib/utils";
import { useAssembly, useVehicle } from "../use-vehicles";
import { AccountMenu } from "./account-menu";
import { NotificationsMenu } from "./notifications-menu";
import { ProgramMenu } from "./program-menu";
import { ServerMenu } from "./server-menu";

const [gameDate, gameTime] = previewGameTime.split("T");
const breadcrumbPages = [...sections, account, lab];
const detailSegments = new Set(["catalog", "operations", "infrastructure"]);
const currentPageClassName = "cursor-default truncate px-1 text-breadcrumb-foreground select-none sm:px-2.5";
const breadcrumbLink = "shrink-0 px-1 text-link underline-offset-4 hover:underline sm:px-2.5";

const BreadcrumbSeparator = () => <span aria-hidden className="cursor-default select-none">/</span>;
const BreadcrumbSkeleton = () => <span aria-hidden className="mx-1 h-3.5 w-20 animate-pulse rounded-xs bg-muted sm:mx-2.5" />;

function DetailBreadcrumb({ slug, parent, name }: { slug: string; parent: string; name?: string }) {
  return (
    <>
      <Link href={sectionHref(slug)} className={breadcrumbLink}>{parent}</Link>
      <BreadcrumbSeparator />
      {name === undefined ? <BreadcrumbSkeleton /> : <span aria-current="page" className={currentPageClassName} title={name}>{name}</span>}
    </>
  );
}

function VehicleBreadcrumb({ id }: { id: string }) {
  const vehicle = useVehicle(id);
  return <DetailBreadcrumb slug="catalog" parent="Catalog" name={vehicle === undefined ? undefined : (vehicle?.name ?? "Vehicle not found")} />;
}

function AssemblyBreadcrumb({ vehicleId, assemblyId }: { vehicleId: string; assemblyId: string }) {
  const vehicle = useVehicle(vehicleId);
  const assembly = useAssembly(vehicleId, assemblyId);
  return (
    <>
      <Link href={sectionHref("catalog")} className={breadcrumbLink}>Catalog</Link>
      <BreadcrumbSeparator />
      {vehicle === undefined ? (
        <BreadcrumbSkeleton />
      ) : vehicle ? (
        <Link href={sectionHref("catalog", vehicle.uuid)} className={cn(breadcrumbLink, "max-w-44 truncate")} title={vehicle.name}>
          {vehicle.name}
        </Link>
      ) : (
        <span className={currentPageClassName}>Vehicle not found</span>
      )}
      <BreadcrumbSeparator />
      {assembly === undefined ? (
        <BreadcrumbSkeleton />
      ) : (
        <span aria-current="page" className={currentPageClassName} title={assembly?.name ?? "Assembly not found"}>
          {assembly?.name ?? "Assembly not found"}
        </span>
      )}
    </>
  );
}

export function DashboardTopbar() {
  const segment = useSelectedLayoutSegment();
  const { id, assemblyId } = useParams<{ id?: string; assemblyId?: string }>();
  const page = breadcrumbPages.find(({ slug }) => slug === segment);
  const decodedId = id ? decodeURIComponent(id) : null;
  const decodedAssemblyId = assemblyId ? decodeURIComponent(assemblyId) : null;
  const isDetail = Boolean(decodedId && segment && detailSegments.has(segment));

  function renderBreadcrumb() {
    if (segment === null) return <span aria-current="page" className={currentPageClassName}>Dashboard</span>;
    if (isDetail && decodedId) {
      if (segment === "catalog") {
        return decodedAssemblyId
          ? <AssemblyBreadcrumb vehicleId={decodedId} assemblyId={decodedAssemblyId} />
          : <VehicleBreadcrumb id={decodedId} />;
      }
      if (segment === "infrastructure") {
        const name = facilityName(decodedId);
        return (
          <>
            <Link href={sectionHref("catalog")} className={breadcrumbLink}>Catalog</Link>
            <BreadcrumbSeparator />
            <Link href={`${sectionHref("catalog")}?tab=infrastructure`} className={breadcrumbLink}>Infrastructure</Link>
            <BreadcrumbSeparator />
            <span aria-current="page" className={currentPageClassName} title={name}>{name}</span>
          </>
        );
      }
      if (page) {
        const name = segment === "operations" ? operationName(decodedId) : decodedId;
        return <DetailBreadcrumb slug={page.slug} parent={page.label} name={name} />;
      }
    }
    return page ? <span aria-current="page" className={currentPageClassName}>{page.label}</span> : null;
  }

  return (
    <header className="flex h-10 items-stretch justify-between border-b">
      <div className="flex min-w-0 items-stretch">
        <div className="grid w-10 shrink-0 place-items-center max-[420px]:hidden">
          <Logo className="size-4.5 text-muted-foreground" />
        </div>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 pl-1 text-sm text-muted-foreground sm:gap-2">
          <ProgramMenu switchHref={isDetail && segment === "catalog" ? sectionHref("catalog") : undefined} />
          <BreadcrumbSeparator />
          {renderBreadcrumb()}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 pl-2 pr-1">
        <Button type="button"
          className={cn("font-normal text-breadcrumb-foreground max-sm:px-1", isDetail ? "max-[540px]:hidden" : "max-[360px]:hidden")}
          title="KSP RSS game time preview">
          <time dateTime={previewGameTime} className="flex flex-col items-end gap-x-2 leading-none tabular-nums sm:flex-row sm:items-center">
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
