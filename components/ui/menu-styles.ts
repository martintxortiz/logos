import { cn } from "@/lib/utils";

export const panelOffset = 8;
export const rowClass = "min-h-8 px-2.5";
export const menuSeparatorClass = "mx-0 my-1 h-px shrink-0 border-0 bg-border";
export const surfaceClass =
  "rounded-xs bg-topbar-menu text-sm text-popover-foreground ring-1 ring-topbar-menu-border";
export const fieldLabelClass = "grid gap-1 text-sm text-breadcrumb-foreground";
export const inputClass =
  "h-8 w-full rounded-xs bg-muted px-2 text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-50";
export const panelClass = cn(
  "max-h-(--available-height) w-72 min-w-0 max-w-[calc(100vw-1rem)] gap-0 overflow-y-auto p-1",
  surfaceClass,
);
export const popupSurfaceClass = cn(
  "z-50 max-h-(--available-height) w-72 min-w-0 max-w-[calc(100vw-1rem)] origin-(--transform-origin) overflow-hidden shadow-md duration-100 outline-none data-[side=bottom]:slide-in-from-top-2 data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:overflow-hidden data-closed:fade-out-0 data-closed:zoom-out-95",
  surfaceClass,
);
export const menuItemClass =
  `${rowClass} relative flex w-full cursor-pointer items-center gap-1.5 rounded-xs py-0 text-left text-sm font-normal text-breadcrumb-foreground outline-none select-none hover:bg-topbar-menu-highlight hover:text-foreground focus:bg-topbar-menu-highlight focus:text-foreground not-data-[variant=destructive]:focus:**:text-foreground data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`;
