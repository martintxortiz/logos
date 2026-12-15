"use client";

import { useRouter } from "next/navigation";
import { AccountMenu } from "@/components/dashboard/topbar/account-menu";
import { Logo } from "@/components/ui/logo";
import { CreateProgramForm } from "./create-program-form";

export function CreateFirstProgram() {
  const router = useRouter();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-10 items-stretch justify-between border-b">
        <div className="grid w-10 shrink-0 place-items-center">
          <Logo className="size-4.5 text-muted-foreground" />
        </div>
        <div className="flex shrink-0 items-center pr-1">
          <AccountMenu current={false} />
        </div>
      </header>

      <main className="grid flex-1 place-items-center p-6">
        <div className="flex w-full max-w-xs flex-col items-center">
          <Logo className="size-8 text-foreground" />

          <h1 className="mt-4 text-center text-xl font-semibold">
            Create Your First Program
          </h1>

          <CreateProgramForm
            inputId="program-name"
            submitLabel="Create program"
            className="mt-6 w-full"
            onCreated={() => {
              router.push("/dashboard");
              router.refresh();
            }}
          />
        </div>
      </main>
    </div>
  );
}
