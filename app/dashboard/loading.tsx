import { CircularDots } from "loading-dev";

export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="grid min-h-[40vh] place-items-center text-muted-foreground"
    >
      <CircularDots size={20} className="size-5" />
    </div>
  );
}
