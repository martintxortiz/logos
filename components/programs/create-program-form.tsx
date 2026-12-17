"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { fieldLabelClass, inputClass } from "@/components/ui/menu-styles";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn, getErrorMessage } from "@/lib/utils";

export function CreateProgramForm({ inputId, submitLabel, onCreated, onCancel, onPendingChange, className }: {
  inputId: string;
  submitLabel: string;
  onCreated: (id: Id<"programs">) => void;
  onCancel?: () => void;
  onPendingChange?: (pending: boolean) => void;
  className?: string;
}) {
  const createProgram = useMutation(api.programs.create);
  const [name, setName] = useState("");
  const [pending, setPendingState] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setPending(next: boolean) {
    setPendingState(next);
    onPendingChange?.(next);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(null);
    setPending(true);
    try {
      const id = await createProgram({ name: trimmed });
      if (onCancel) setPending(false);
      onCreated(id);
    } catch (err) {
      setError(getErrorMessage(err, "Could not create program."));
      setPending(false);
    }
  }

  const submitButton = (
    <Button type="submit" variant="primary" loading={pending} disabled={!name.trim()} className={cn("w-full", !onCancel && "mt-1")}>
      {submitLabel}
    </Button>
  );

  return (
    <form onSubmit={handleSubmit} className={cn("grid gap-3", className)}>
      <label htmlFor={inputId} className={fieldLabelClass}>
        Program name
        <input
          id={inputId} name="name" type="text" placeholder="e.g. Starship"
          value={name} onChange={e => setName(e.target.value)}
          maxLength={80} autoFocus required disabled={pending} className={inputClass}
        />
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {onCancel ? (
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          <Button type="button" variant="muted" disabled={pending} onClick={onCancel} className="w-full">Cancel</Button>
          {submitButton}
        </div>
      ) : submitButton}
    </form>
  );
}
