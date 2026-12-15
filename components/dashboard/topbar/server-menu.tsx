import { BareMetalServer, Renew, Settings } from "@carbon/icons-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { menuItemClass, menuSeparatorClass, rowClass } from "@/components/ui/menu-styles";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useConnection } from "../connection-provider";

const connectionFields = [
  { key: "computerName", label: "Sim computer" },
  { key: "ipAddress", label: "IP address" },
  { key: "ping", label: "Ping" },
  { key: "uptime", label: "Uptime" },
  { key: "krpcVersion", label: "kRPC version" },
  { key: "kspVersion", label: "KSP version" },
] as const;

export function ServerMenu() {
  const { connected, details, reloadConnection } = useConnection();
  const status = connected ? "Connected" : "Disconnected";
  const statusColor = connected ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400";

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`Server: ${status}`}
        title={`Server: ${status}`}
        render={<Button size="icon" className="relative" />}
      >
        <BareMetalServer className="size-4.5" aria-hidden />
        <span
          aria-hidden
          className={cn("pointer-events-none absolute top-1 right-1 size-1.5 rounded-full bg-current", statusColor)}
        />
      </PopoverTrigger>
      <PopoverContent
        aria-label="Connection"
        align="end"
        initialFocus={(interaction) => interaction === "keyboard"}
      >
        <button type="button" className={menuItemClass} onClick={reloadConnection}>
          <Renew className="size-4.5" aria-hidden />
          Reload Connection
        </button>
        <PopoverClose className={menuItemClass} nativeButton={false} render={<Link href="/dashboard/lab" />}>
          <Settings className="size-4.5" aria-hidden />
          Connection Settings
        </PopoverClose>
        <hr className={menuSeparatorClass} />
        <dl className="whitespace-nowrap">
          <div className={cn(rowClass, "flex items-center justify-between gap-2")}>
            <dt className="text-breadcrumb-foreground">Connection</dt>
            <dd className={statusColor}>{connected ? "OK" : "KO"}</dd>
          </div>
          {connectionFields.map(({ key, label }) => (
            <div key={key} className={cn(rowClass, "flex items-center justify-between gap-2")}>
              <dt className="shrink-0 text-breadcrumb-foreground">{label}</dt>
              <dd
                className="min-w-0 truncate text-right text-muted-foreground"
                title={details?.[key]}
                aria-label={details ? undefined : "Unavailable"}
              >
                {details?.[key] ?? "—"}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
