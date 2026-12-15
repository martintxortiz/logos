import Link from "next/link";
import { DashboardHeading } from "@/components/dashboard/dashboard-heading";

export default async function OperationItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <DashboardHeading>{decodeURIComponent(id)}</DashboardHeading>
      <Link href="/dashboard/operations" className="text-sm text-breadcrumb-foreground hover:underline">
        Back to Operations
      </Link>
    </>
  );
}
