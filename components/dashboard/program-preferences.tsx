"use client";

import { TrashCan } from "@carbon/icons-react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog, useDeleteDialog } from "@/components/ui/dialog";
import { inputClass, surfaceClass } from "@/components/ui/menu-styles";
import { api } from "@/convex/_generated/api";
import { cn, getErrorMessage } from "@/lib/utils";
import { DashboardHeading } from "./dashboard-heading";
import { useProgram } from "./program-provider";

export function ProgramPreferences() {
  const { active, loading, setSelectedId } = useProgram();
  const renameProgram = useMutation(api.programs.rename);
  const removeProgram = useMutation(api.programs.remove);
  const router = useRouter();

  const [name, setName] = useState(active?.name ?? "");
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);

  const { openDialog, dialogProps } = useDeleteDialog(async () => {
    if (!active) return;
    const { hasRemaining } = await removeProgram({ id: active._id });
    setSelectedId(null);
    router.push(hasRemaining ? "/dashboard" : "/onboarding");
    router.refresh();
  }, "Could not delete program.");

  useEffect(() => {
    setName(active?.name ?? "");
    setRenameError(null);
  }, [active?._id, active?.name]);

  async function handleRename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!active || !trimmed || trimmed === active.name || renaming) return;
    setRenameError(null);
    setRenaming(true);
    try {
      await renameProgram({ id: active._id, name: trimmed });
    } catch (err) {
      setRenameError(getErrorMessage(err, "Could not rename program."));
    } finally {
      setRenaming(false);
    }
  }

  const trimmed = name.trim();

  return (
    <div className="flex max-w-sm flex-col gap-4">
      <DashboardHeading>Program Preferences</DashboardHeading>

      <form onSubmit={handleRename} className={cn(surfaceClass, "flex flex-col gap-2.5 p-3")}>
        <div className="min-w-0">
          <label htmlFor="rename-program-name" className="text-sm text-foreground">Rename program</label>
          <p className="truncate text-xs text-muted-foreground">
            {loading ? "Loading program…" : active ? `Update the name for ${active.name}.` : "No program selected."}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            id="rename-program-name"
            name="name"
            type="text"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={80}
            required
            disabled={!active || renaming}
            className={cn(inputClass, "min-w-0 flex-1")}
          />
          <Button
            type="submit"
            variant="primary"
            loading={renaming}
            disabled={!active || !trimmed || trimmed === active.name}
          >
            Save
          </Button>
        </div>
        {renameError && <p role="alert" className="text-xs text-destructive">{renameError}</p>}
      </form>

      <div className={cn(surfaceClass, "flex items-center justify-between gap-4 p-3")}>
        <div className="min-w-0">
          <p className="text-sm text-foreground">Delete program</p>
          <p className="truncate text-xs text-muted-foreground">
            {loading ? "Loading program…" : active ? `Permanently delete ${active.name}.` : "No program selected."}
          </p>
        </div>
        <Button type="button" variant="destructive" disabled={!active || renaming} onClick={openDialog}>
          <TrashCan aria-hidden />
          Delete
        </Button>
      </div>

      <ConfirmDeleteDialog
        {...dialogProps}
        title="Delete program"
        description={
          <>Delete <span className="font-medium text-foreground">{active?.name}</span>? This action cannot be undone.</>
        }
        actionsClassName="mt-1"
      />
    </div>
  );
}
