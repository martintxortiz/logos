import { CircularDots } from "loading-dev";
import Link from "next/link";
import type { ReactNode } from "react";
import type { AssemblyStatus } from "@/lib/assembly-specs";

const statusBackgrounds: Record<AssemblyStatus, string> = {
  ACTIVE: "bg-green-500",
  TEST: "bg-amber-400",
  GROUNDED: "bg-red-400",
  RETIRED: "bg-neutral-400",
};

export function DashboardHeading({ children }: { children: ReactNode }) {
  return <h1 className="text-xl font-semibold">{children}</h1>;
}

export function LoadingView() {
  return (
    <div role="status" aria-label="Loading" className="grid flex-1 place-items-center text-muted-foreground">
      <CircularDots size={20} className="size-5" />
    </div>
  );
}

export function DashboardBackView({ heading, href, backLabel }: { heading: ReactNode; href: string; backLabel: string }) {
  return (
    <section>
      <DashboardHeading>{heading}</DashboardHeading>
      <Link href={href} className="text-sm text-breadcrumb-foreground hover:underline">
        Back to {backLabel}
      </Link>
    </section>
  );
}

export function AssemblyStatusBadge({ status }: { status: AssemblyStatus }) {
  return (
    <span className={`inline-flex h-5 items-center rounded-xs px-1 text-xs font-semibold text-neutral-950 ${statusBackgrounds[status]}`}>
      {status}
    </span>
  );
}
