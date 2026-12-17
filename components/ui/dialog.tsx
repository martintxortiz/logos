"use client";

import { Close } from "@carbon/icons-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useState, type ReactNode } from "react";
import { cn, getErrorMessage } from "@/lib/utils";
import { Button } from "./button";

export const Dialog = (props: DialogPrimitive.Root.Props) => <DialogPrimitive.Root data-slot="dialog" {...props} />;
const DialogClose = (props: DialogPrimitive.Close.Props) => <DialogPrimitive.Close data-slot="dialog-close" {...props} />;

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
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

export function ConfirmDeleteDialog({ open, onOpenChange, title, description, error, deleting, onConfirm, actionsClassName }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  error?: string | null;
  deleting: boolean;
  onConfirm: () => void;
  actionsClassName?: string;
}) {
  const handleOpenChange = (next: boolean) => { if (!deleting) onOpenChange(next); };
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent title={title} closeDisabled={deleting}>
        <p className="text-sm text-breadcrumb-foreground wrap-anywhere">{description}</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className={cn("grid grid-cols-2 gap-1.5", actionsClassName)}>
          <Button type="button" variant="muted" disabled={deleting} onClick={() => handleOpenChange(false)} className="w-full">Cancel</Button>
          <Button type="button" variant="destructive" loading={deleting} onClick={onConfirm} className="w-full">Delete</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useDeleteDialog(onDelete: () => Promise<void>, fallbackError: string) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onOpenChange(next: boolean) {
    if (deleting) return;
    setOpen(next);
    if (!next) setError(null);
  }

  function openDialog() {
    setError(null);
    setOpen(true);
  }

  async function onConfirm() {
    if (deleting) return;
    setError(null);
    setDeleting(true);
    try {
      await onDelete();
    } catch (err) {
      setError(getErrorMessage(err, fallbackError));
      setDeleting(false);
    }
  }

  return { deleting, openDialog, dialogProps: { open, onOpenChange, deleting, error, onConfirm } };
}
