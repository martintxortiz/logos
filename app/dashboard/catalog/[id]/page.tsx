import Link from "next/link";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";

export default async function CatalogItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <DashboardHeading>{decodeURIComponent(id)}</DashboardHeading>
      <Link href="/dashboard/catalog" className="text-sm text-breadcrumb-foreground hover:underline">
        Back to Catalog
      </Link>
    </>
  );
}
