import { AssemblyDetail } from "@/components/dashboard/assembly-detail";

export default async function AssemblyItem({ params }: { params: Promise<{ id: string; assemblyId: string }> }) {
  const { id, assemblyId } = await params;
  return <AssemblyDetail vehicleUuid={decodeURIComponent(id)} assemblyId={decodeURIComponent(assemblyId)} />;
}
