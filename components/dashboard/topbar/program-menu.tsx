import { Add, ChevronDown, Settings } from "@carbon/icons-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreateProgramForm } from "@/components/programs/create-program-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Id } from "@/convex/_generated/dataModel";
import { useProgram } from "../program-provider";

export function ProgramMenu({ switchHref }: { switchHref?: string }) {
  const { programs, loading, active, setSelectedId } = useProgram();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);

  function handleDialogOpenChange(open: boolean) {
    if (!pending) setCreating(open);
  }

  function selectProgram(id: Id<"programs">) {
    if (id === active?._id) return;
    setSelectedId(id);
    if (switchHref) router.replace(switchHref);
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          aria-label={active ? `${active.name} program switcher` : loading ? "Loading programs" : "Program switcher"}
          aria-busy={loading || undefined}
          render={<Button className="font-normal text-breadcrumb-foreground max-sm:px-1" />}
        >
          {loading ? (
            <span aria-hidden className="h-3.5 w-16 animate-pulse rounded-xs bg-muted" />
          ) : (
            <>
              {active?.name ?? "Programs"}
              <ChevronDown className="size-3" aria-hidden />
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => setCreating(true)}>
            <Add className="size-4.5" aria-hidden />
            New Program
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuGroup aria-label="Space programs">
            {(programs ?? []).map(program => (
              <div key={program._id} className="group/program-row relative flex items-center">
                <DropdownMenuItem
                  onClick={() => selectProgram(program._id)}
                  className="pr-8 group-hover/program-row:bg-topbar-menu-highlight group-hover/program-row:text-foreground aria-[current=true]:text-foreground"
                  aria-current={program._id === active?._id ? "true" : undefined}
                >
                  <span className="truncate">{program.name}</span>
                </DropdownMenuItem>
                <button
                  type="button"
                  aria-label={`${program.name} settings`}
                  title="Program preferences"
                  onClick={e => {
                    e.stopPropagation();
                    setSelectedId(program._id);
                    setMenuOpen(false);
                    router.push("/dashboard/program-preferences");
                  }}
                  className="absolute right-1 inline-flex size-6 cursor-pointer items-center justify-center rounded-xs text-muted-foreground opacity-0 transition-[opacity,color] group-hover/program-row:opacity-100 hover:text-foreground focus-visible:opacity-100"
                >
                  <Settings className="size-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={creating} onOpenChange={handleDialogOpenChange}>
        <DialogContent title="New program" closeDisabled={pending}>
          {creating && (
            <CreateProgramForm
              inputId="new-program-name"
              submitLabel="Create"
              onPendingChange={setPending}
              onCancel={() => handleDialogOpenChange(false)}
              onCreated={id => {
                selectProgram(id);
                setCreating(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
