import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Logos"
      className={cn("bg-current", className)}
      style={{ mask: "url('/icon.svg') center / contain no-repeat" }}
    />
  );
}
