import Link from "next/link";
import { sectionHref } from "@/lib/dashboard-sections";

export function DashboardHeading({ children }: { children: React.ReactNode }) {
  return <h1 className="text-xl font-semibold">{children}</h1>;
}

export function DashboardItemView({ id, section, label }: { id: string; section: string; label: string }) {
  return (
    <>
      <DashboardHeading>{decodeURIComponent(id)}</DashboardHeading>
      <Link href={sectionHref(section)} className="text-sm text-breadcrumb-foreground hover:underline">
        Back to {label}
      </Link>
    </>
  );
}
