import { Notification } from "@carbon/icons-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { panelClass, panelOffset, rowClass } from "./menu-styles";

const exampleEvents = [
  { title: "Connection successful", detail: "kRPC handshake with STARSHIP-SIM completed.", ageMinutes: 2 },
  { title: "Import completed", detail: "The Starship vehicle manifest is ready to review.", ageMinutes: 8 },
];

export function NotificationsMenu() {
  return (
    <Popover>
      <PopoverTrigger aria-label="Notifications" title="Notifications" render={<Button size="icon" />}>
        <Notification className="size-4.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent aria-label="Notifications" align="end" sideOffset={panelOffset} className={panelClass}>
        <ul className="divide-y divide-border">
          {exampleEvents.map(({ title, detail, ageMinutes }) => (
            <li key={title} className={`${rowClass} grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 py-2`}>
              <p className="text-left text-sm font-medium text-breadcrumb-foreground">{title}</p>
              <time dateTime={`PT${ageMinutes}M`} className="whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground">
                {ageMinutes} min ago
              </time>
              <p className="col-span-2 text-left text-xs text-muted-foreground">{detail}</p>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
