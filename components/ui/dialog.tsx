"use client";

import { Close } from "@carbon/icons-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export const Dialog = (props: DialogPrimitive.Root.Props) => <DialogPrimitive.Root data-slot="dialog" {...props} />;
export const DialogClose = (props: DialogPrimitive.Close.Props) => <DialogPrimitive.Close data-slot="dialog-close" {...props} />;

export function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn("text-base font-medium text-foreground", className)} {...props} />;
}

export function DialogContent({
  className,
  title,
  closeDisabled,
  children,
  ...props
}: Omit<DialogPrimitive.Popup.Props, "title"> & { title?: ReactNode; closeDisabled?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50 duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xs bg-background p-4 text-sm text-foreground ring-1 ring-border shadow-lg outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          className,
        )}
        {...props}
      >
        {title !== undefined && (
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>{title}</DialogTitle>
            <DialogClose
              aria-label="Close"
              disabled={closeDisabled}
              render={<Button size="icon" className="size-7 text-breadcrumb-foreground" />}
            >
              <Close aria-hidden />
            </DialogClose>
          </div>
        )}
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}
