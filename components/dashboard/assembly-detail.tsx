"use client";

import { Api, ArrowRight, ArrowUpRight, Download, StateDefinition } from "@carbon/icons-react";
import { useMutation } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentType } from "react";
import { ConfirmDeleteDialog, useDeleteDialog } from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { sectionHref } from "@/lib/dashboard-sections";
import { formatDisplayId } from "@/lib/id";
import { unassignAssemblyMissions } from "@/lib/local-missions";
import { AssemblyStatusBadge, DashboardBackView, DashboardHeading, LoadingView } from "./dashboard-heading";
import { CopyReference, DetailDeleteMenu, SectionTabPanel, SectionTabs } from "./detail-ui";
import { useAssembly, useVehicle } from "./use-vehicles";

const assemblyTabs = [
  { value: "overview", label: "Overview", icon: StateDefinition },
  { value: "operations", label: "Operations", icon: Api },
] as const;

const railLinkClass =
  "group flex w-full cursor-pointer items-center justify-between gap-2 text-left text-sm text-breadcrumb-foreground transition-colors hover:text-link disabled:pointer-events-none disabled:opacity-50";
const railTextClass =
  "underline decoration-dotted decoration-muted-foreground/70 underline-offset-2 transition-colors group-hover:decoration-link";

const DEFAULT_CODEBASE_URL = "https://github.com/martintxortiz/logos";
const DESCRIPTION_PLACEHOLDER =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";

function formatBytes(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10_240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function RailLink({ label, href, icon: Icon, internal, download, title }: {
  label: string;
  href: string | null;
  icon: ComponentType<{ "aria-hidden"?: boolean; className?: string }>;
  internal?: boolean;
  download?: string;
  title?: string;
}) {
  if (!href) {
    return (
      <span className="flex w-full items-center justify-between gap-2 text-sm text-muted-foreground opacity-50">
        <span>{label}</span>
        <Icon aria-hidden className="size-3.5 shrink-0" />
      </span>
    );
  }
  const content = (
    <>
      <span className={railTextClass}>{label}</span>
      <Icon aria-hidden className="size-3.5 shrink-0" />
    </>
  );
  if (internal) return <Link href={href} className={railLinkClass}>{content}</Link>;
  return (
    <a
      href={href}
      download={download}
      title={title}
      target={download ? undefined : "_blank"}
      rel={download ? undefined : "noopener noreferrer"}
      className={railLinkClass}
    >
      {content}
    </a>
  );
}

export function AssemblyDetail({ vehicleUuid, assemblyId }: { vehicleUuid: string; assemblyId: string }) {
  const vehicle = useVehicle(vehicleUuid);
  const assembly = useAssembly(vehicleUuid, assemblyId);
  const removeAssembly = useMutation(api.assemblies.remove);
  const router = useRouter();
  const { deleting, openDialog, dialogProps } = useDeleteDialog(async () => {
    if (!vehicle || !assembly) return;
    await removeAssembly({ programId: vehicle.programId, vehicleId: vehicle._id, id: assembly._id });
    try {
      unassignAssemblyMissions(vehicle, assembly._id);
    } catch {
      // Ignore local storage cleanup failures; the assembly is already removed on Convex.
    }
    router.replace(sectionHref("catalog", vehicle.uuid));
  }, "Could not delete the assembly. Try again.");

  if (vehicle === undefined || assembly === undefined || (assembly === null && deleting)) return <LoadingView />;
  if (vehicle === null) return <DashboardBackView heading="Vehicle not found" href={sectionHref("catalog")} backLabel="Catalog" />;
  if (assembly === null) {
    return <DashboardBackView heading="Assembly not found" href={sectionHref("catalog", vehicle.uuid)} backLabel={vehicle.name} />;
  }

  const displayId = assembly.uuid ? formatDisplayId(assembly.uuid) : assembly._id;
  const craftSize = formatBytes(assembly.craftSizeBytes);
  const craftFileName = assembly.craftFileName ?? `${assembly.name}.craft`;
  const operationsHref = `${sectionHref("operations")}?vehicle=${encodeURIComponent(vehicle.name)}`;
  const codebaseUrl = assembly.repository?.url ?? DEFAULT_CODEBASE_URL;
  const specPdfHref = assembly.craftUrl
    ? `/api/craft/spec-pdf?${new URLSearchParams({
      programId: vehicle.programId,
      vehicleUuid: vehicle.uuid,
      assemblyId: assembly.uuid ?? assembly._id,
    })}`
    : null;

  return (
    <section className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1.5">
        <DashboardHeading><span className="wrap-anywhere">{assembly.name}</span></DashboardHeading>
        <AssemblyStatusBadge status={assembly.status} />
        <CopyReference value={displayId} label="assembly" />
        <DetailDeleteMenu label="Delete assembly" onDelete={openDialog} />
      </div>

      <SectionTabs label="Assembly details" tabs={assemblyTabs} className="flex flex-1 flex-col">
        <SectionTabPanel value="overview" className="-mx-4 -mb-4 flex flex-1 flex-col outline-none [&[hidden]]:hidden">
          <div className="flex flex-1 flex-col md:flex-row">
            <div className="min-w-0 flex-1 p-4">
              <div className="w-full">
                <h2 className="mb-1.5 text-xs font-medium text-muted-foreground">Description</h2>
                <p className="text-sm leading-relaxed text-foreground/90">{DESCRIPTION_PLACEHOLDER}</p>
              </div>
            </div>

            <aside
              aria-label="Assembly links"
              className="w-full shrink-0 border-t p-4 md:w-56 md:border-t-0 md:border-l"
            >
              <div className="flex flex-col items-start gap-2.5">
                <RailLink label="Operations" href={operationsHref} icon={ArrowRight} internal />
                <RailLink label="Spec Sheet" href={specPdfHref} icon={ArrowUpRight} />
                <RailLink label="Codebase" href={codebaseUrl} icon={ArrowUpRight} />
                <RailLink
                  label="Craft File"
                  href={assembly.craftUrl}
                  icon={Download}
                  download={craftFileName}
                  title={craftSize ? `Download ${craftFileName} (${craftSize})` : `Download ${craftFileName}`}
                />
              </div>
            </aside>
          </div>
        </SectionTabPanel>

        <SectionTabPanel value="operations" className="pt-4 outline-none" />
      </SectionTabs>

      <ConfirmDeleteDialog
        {...dialogProps}
        title="Delete assembly"
        description={
          <>
            Permanently delete <strong>{assembly.name}</strong> (<code className="text-xs">{displayId}</code>)?
            Missions will be kept with no assembly assigned.
          </>
        }
      />
    </section>
  );
}
