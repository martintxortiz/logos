"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@/lib/utils";
import { panelOffset, popupSurfaceClass } from "./menu-styles";
import { ScrollArea } from "./scroll-area";

export const Popover = (props: PopoverPrimitive.Root.Props) => <PopoverPrimitive.Root data-slot="popover" {...props} />;
export const PopoverTrigger = (props: PopoverPrimitive.Trigger.Props) => <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
export const PopoverClose = (props: PopoverPrimitive.Close.Props) => <PopoverPrimitive.Close data-slot="popover-close" {...props} />;

export function PopoverContent({
  className,
  align = "center",
  alignOffset = 0,
  side = "bottom",
  sideOffset = panelOffset,
  children,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<PopoverPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner align={align} alignOffset={alignOffset} side={side} sideOffset={sideOffset} className="isolate z-50">
        <PopoverPrimitive.Popup data-slot="popover-content" className={cn(popupSurfaceClass, "flex flex-col", className)} {...props}>
          <ScrollArea viewportClassName="max-h-(--available-height)" contentClassName="flex flex-col p-1">
            {children}
          </ScrollArea>
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}
