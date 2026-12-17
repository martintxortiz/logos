"use client";

import type { ComponentProps } from "react";
import { ChevronDown } from "@carbon/icons-react";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { menuItemClass, menuSeparatorClass, panelOffset, popupSurfaceClass } from "./menu-styles";
import { ScrollArea } from "./scroll-area";

const indicatorClass = "pointer-events-none absolute right-2 flex items-center justify-center";

export const DropdownMenu = (props: MenuPrimitive.Root.Props) => <MenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
export const DropdownMenuTrigger = (props: MenuPrimitive.Trigger.Props) => <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
export const DropdownMenuGroup = (props: MenuPrimitive.Group.Props) => <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
export const DropdownMenuSub = (props: MenuPrimitive.SubmenuRoot.Props) => <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />;
export const DropdownMenuRadioGroup = (props: MenuPrimitive.RadioGroup.Props) => <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />;

export function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  anchor,
  side = "bottom",
  sideOffset = panelOffset,
  collisionPadding,
  className,
  children,
  ...props
}: MenuPrimitive.Popup.Props &
  Pick<MenuPrimitive.Positioner.Props, "align" | "alignOffset" | "anchor" | "side" | "sideOffset" | "collisionPadding">) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-50 outline-none"
        align={align}
        alignOffset={alignOffset}
        anchor={anchor}
        side={side}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
      >
        <MenuPrimitive.Popup data-slot="dropdown-menu-content" className={cn(popupSurfaceClass, className)} {...props}>
          <ScrollArea viewportClassName="max-h-(--available-height)" contentClassName="p-1">
            {children}
          </ScrollArea>
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

export function DropdownMenuLabel({ className, ...props }: MenuPrimitive.GroupLabel.Props) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      className={cn("px-1.5 py-1 text-xs font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}

export function DropdownMenuItem({
  className,
  variant = "default",
  ...props
}: MenuPrimitive.Item.Props & { variant?: "default" | "destructive" }) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={cn(
        "group/dropdown-menu-item",
        menuItemClass,
        "data-[variant=destructive]:text-destructive data-[variant=destructive]:hover:bg-red-600 data-[variant=destructive]:hover:text-white data-[variant=destructive]:focus:bg-red-600 data-[variant=destructive]:focus:text-white data-[variant=destructive]:*:[svg]:text-destructive data-[variant=destructive]:hover:*:[svg]:text-white data-[variant=destructive]:focus:*:[svg]:text-white",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuSubTrigger({
  className,
  hideArrow,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props & { hideArrow?: boolean }) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      className={cn(
        menuItemClass,
        "data-popup-open:bg-topbar-menu-highlight data-popup-open:text-foreground data-open:bg-topbar-menu-highlight data-open:text-foreground",
        className,
      )}
      {...props}
    >
      {children}
      {!hideArrow && <ChevronRightIcon className="ml-auto" />}
    </MenuPrimitive.SubmenuTrigger>
  );
}

export function DropdownMenuSubContent({
  align = "start",
  alignOffset = -3,
  side = "right",
  sideOffset = 0,
  className,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="dropdown-menu-sub-content"
      className={cn("shadow-lg", className)}
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      {...props}
    />
  );
}

export function DropdownMenuCheckboxItem({ className, children, checked, ...props }: MenuPrimitive.CheckboxItem.Props) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(menuItemClass, "pr-7", className)}
      checked={checked}
      {...props}
    >
      <span className={indicatorClass} data-slot="dropdown-menu-checkbox-item-indicator">
        <MenuPrimitive.CheckboxItemIndicator><CheckIcon /></MenuPrimitive.CheckboxItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  );
}

export function DropdownMenuRadioItem({ className, children, ...props }: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(menuItemClass, "pr-7", className)}
      {...props}
    >
      <span className={indicatorClass} data-slot="dropdown-menu-radio-item-indicator">
        <MenuPrimitive.RadioItemIndicator><CheckIcon /></MenuPrimitive.RadioItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  );
}

export function DropdownMenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return <MenuPrimitive.Separator data-slot="dropdown-menu-separator" className={cn(menuSeparatorClass, className)} {...props} />;
}

export function DropdownSelect<T extends string>({ id, label, options, value, placeholder, onChange, disabled }: {
  id?: string;
  label: string;
  options: readonly T[];
  value: NoInfer<T> | "";
  placeholder?: string;
  onChange: (value: NoInfer<T>) => void;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id={id}
        aria-label={id ? undefined : `${label}: ${value}`}
        disabled={disabled}
        render={<Button type="button" variant="muted" className="w-full justify-between px-2" />}
      >
        <span className={cn("truncate", !value && "text-muted-foreground")}>{value || placeholder}</span>
        <ChevronDown className="size-3.5 text-breadcrumb-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-(--anchor-width)">
        <DropdownMenuRadioGroup aria-label={label} value={value} onValueChange={next => onChange(next as T)}>
          {options.map(option => (
            <DropdownMenuRadioItem key={option} value={option} closeOnClick>
              <span className="wrap-anywhere">{option}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
