"use client";

import { Close, TrashCan } from "@carbon/icons-react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { surfaceClass } from "@/components/ui/menu-styles";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { DashboardHeading } from "./dashboard-heading";
import { useProgram } from "./program-provider";

export function ProgramPreferences() {
  const { active, loading, setSelectedId } = useProgram();
  const removeProgram = useMutation(api.programs.remove);
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(open: boolean) {
    if (pending) return;
    setConfirming(open);
    if (!open) setError(null);
  }

  async function handleDelete() {
    if (!active) return;
    setError(null);
    setPending(true);
    try {
      const { hasRemaining } = await removeProgram({ id: active._id });
      setSelectedId(null);
      router.push(hasRemaining ? "/dashboard" : "/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete program.");
      setPending(false);
    }
  }

  return (
    <div className="flex max-w-sm flex-col gap-4">
      <DashboardHeading>Program Preferences</DashboardHeading>

      <div className={cn(surfaceClass, "flex items-center justify-between gap-4 p-3")}>
        <div className="min-w-0">
          <p className="text-sm text-foreground">Delete program</p>
          <p className="truncate text-xs text-muted-foreground">
            {loading
              ? "Loading program…"
              : active
                ? `Permanently delete ${active.name}.`
                : "No program selected."}
          </p>
        </div>
        <Button
          type="button"
          variant="destructive"
          disabled={!active}
          onClick={() => setConfirming(true)}
        >
          <TrashCan aria-hidden />
          Delete
        </Button>
      </div>

      <Dialog open={confirming} onOpenChange={handleOpenChange}>
        <DialogContent>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>Delete program</DialogTitle>
            <DialogClose
              aria-label="Close"
              disabled={pending}
              render={<Button size="icon" className="size-7 text-breadcrumb-foreground" />}
            >
              <Close aria-hidden />
            </DialogClose>
          </div>

          <p className="text-sm text-breadcrumb-foreground">
            Delete <span className="font-medium text-foreground">{active?.name}</span>? This action cannot be undone.
          </p>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="mt-1 grid grid-cols-2 gap-1.5">
            <Button
              type="button"
              variant="muted"
              disabled={pending}
              onClick={() => handleOpenChange(false)}
              className="w-full"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={pending}
              onClick={handleDelete}
              className="w-full"
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
