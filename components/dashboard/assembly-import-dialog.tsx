"use client";

import { Upload } from "@carbon/icons-react";
import { useMutation } from "convex/react";
import { CircularDots } from "loading-dev";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownSelect } from "@/components/ui/dropdown-menu";
import { fieldLabelClass, inputClass } from "@/components/ui/menu-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ASSEMBLY_STATUSES, type AssemblyStatus } from "@/lib/assembly-specs";
import type { CraftPreviewResult } from "@/lib/ksp-craft";
import { cn, getErrorMessage } from "@/lib/utils";
import { CraftPreview } from "./craft-preview";

type Step = "select" | "confirm" | "details";

async function uploadBlobToConvex(uploadUrl: string, body: Blob, contentType: string): Promise<Id<"_storage">> {
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body,
  });
  if (!response.ok) throw new Error("Upload failed.");
  const payload = (await response.json()) as { storageId?: Id<"_storage"> };
  if (!payload.storageId) throw new Error("Upload did not return a storage ID.");
  return payload.storageId;
}

export function AssemblyImportDialog({
  open,
  onOpenChange,
  programId,
  vehicleId,
  existingNames,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  programId: Id<"programs">;
  vehicleId: Id<"vehicles">;
  existingNames: string[];
  onImported: () => void;
}) {
  const generateUploadUrl = useMutation(api.assemblies.generateUploadUrl);
  const createAssembly = useMutation(api.assemblies.create);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("select");
  const [file, setFile] = useState<File | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [preview, setPreview] = useState<CraftPreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [name, setName] = useState("");
  const [status, setStatus] = useState<AssemblyStatus>("ACTIVE");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const busy = loadingPreview || saving;
  const duplicate = existingNames.some(existing => existing.toLowerCase() === name.trim().toLowerCase());

  function resetAll() {
    setStep("select");
    setFile(null);
    setLoadingPreview(false);
    setPreview(null);
    setPreviewError(null);
    setDragging(false);
    setName("");
    setStatus("ACTIVE");
    setSaving(false);
    setSaveError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleOpenChange(nextOpen: boolean) {
    if (busy) return;
    if (!nextOpen) resetAll();
    onOpenChange(nextOpen);
  }

  async function handleFileSelected(selected: File | null) {
    if (!selected || loadingPreview) return;
    if (!selected.name.toLowerCase().endsWith(".craft")) {
      setPreviewError("Select a .craft file.");
      return;
    }
    setFile(selected);
    setPreviewError(null);
    setSaveError(null);
    setLoadingPreview(true);
    try {
      const formData = new FormData();
      formData.append("file", selected);
      const response = await fetch("/api/craft/preview", { method: "POST", body: formData });
      const data = (await response.json().catch(() => null)) as (CraftPreviewResult & { error?: string }) | null;
      if (!response.ok || !data || data.error) {
        throw new Error(data?.error ?? "Could not load .craft file.");
      }
      setPreview(data);
      setName(data.craftName.slice(0, 80));
      setStep("confirm");
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Could not load .craft file.");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !preview || !name.trim() || duplicate || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const upload = async (body: Blob, contentType: string) =>
        uploadBlobToConvex(await generateUploadUrl({ programId, vehicleId }), body, contentType);
      const [craftStorageId, schematicStorageId] = await Promise.all([
        upload(file, "text/plain; charset=utf-8"),
        preview.schematicSvg
          ? upload(new Blob([preview.schematicSvg], { type: "image/svg+xml" }), "image/svg+xml")
          : Promise.resolve(undefined),
      ]);

      await createAssembly({
        programId,
        vehicleId,
        name: name.trim(),
        status,
        craftStorageId,
        craftFileName: file.name,
        craftSizeBytes: file.size,
        schematicStorageId,
        craftStats: preview.stats,
        craftParts: preview.parts,
      });
      resetAll();
      onOpenChange(false);
      onImported();
    } catch (err) {
      setSaveError(getErrorMessage(err, "Could not save this assembly. Try again."));
    } finally {
      setSaving(false);
    }
  }

  const title = step === "select" ? "Import .craft" : step === "confirm" ? preview?.craftName ?? "Confirm craft" : "New assembly";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent title={title} closeDisabled={busy} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        {step === "select" && (
          <div className="grid gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".craft"
              className="hidden"
              disabled={loadingPreview}
              onChange={event => void handleFileSelected(event.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              disabled={loadingPreview}
              aria-label={loadingPreview ? "Loading" : "Import .craft file"}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={event => {
                event.preventDefault();
                if (!loadingPreview) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={event => {
                event.preventDefault();
                setDragging(false);
                void handleFileSelected(event.dataTransfer.files?.[0] ?? null);
              }}
              className={cn(
                "flex h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xs bg-muted px-4 text-center transition-colors hover:bg-muted-active",
                dragging && "bg-muted-active ring-1 ring-inset ring-ring",
                loadingPreview && "pointer-events-none",
              )}
            >
              {loadingPreview ? (
                <CircularDots size={20} className="size-5 text-muted-foreground" />
              ) : (
                <>
                  <Upload aria-hidden className="size-5 text-breadcrumb-foreground" />
                  <span className="text-sm text-foreground">Drop .craft file or browse</span>
                </>
              )}
            </button>
            {previewError && <p role="alert" className="text-sm text-destructive">{previewError}</p>}
            <Button type="button" variant="muted" disabled={loadingPreview} onClick={() => handleOpenChange(false)} className="w-full">
              Cancel
            </Button>
          </div>
        )}

        {step === "confirm" && preview && file && (
          <div className="grid gap-3">
            <CraftPreview mesh={preview.mesh} schematicSvg={preview.schematicSvg} craftName={preview.craftName} />
            {preview.warning && <p className="text-xs text-muted-foreground">{preview.warning}</p>}
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                type="button"
                variant="muted"
                onClick={() => {
                  setPreview(null);
                  setFile(null);
                  setPreviewError(null);
                  setStep("select");
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              >
                Choose another
              </Button>
              <Button type="button" variant="primary" onClick={() => setStep("details")}>
                Accept
              </Button>
            </div>
          </div>
        )}

        {step === "details" && preview && file && (
          <form className="grid min-w-0 gap-3" onSubmit={handleCreate}>
            <label className={fieldLabelClass}>
              Name
              <input
                autoFocus
                required
                value={name}
                onChange={event => setName(event.target.value)}
                disabled={saving}
                maxLength={80}
                aria-invalid={duplicate}
                className={inputClass}
              />
              {duplicate && <span role="alert" className="text-destructive">Choose a different assembly name.</span>}
            </label>

            <div className={fieldLabelClass}>
              <label htmlFor="import-assembly-status">Status</label>
              <DropdownSelect
                id="import-assembly-status"
                label="Status"
                options={ASSEMBLY_STATUSES}
                value={status}
                onChange={setStatus}
                disabled={saving}
              />
            </div>

            {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}

            <div className="grid grid-cols-2 gap-1.5">
              <Button type="button" variant="muted" disabled={saving} onClick={() => setStep("confirm")}>
                Back
              </Button>
              <Button type="submit" variant="primary" loading={saving} disabled={!name.trim() || duplicate}>
                Continue
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
