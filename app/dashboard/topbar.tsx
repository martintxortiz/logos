"use client";

import { BareMetalServer, ChevronDown, UserAvatar } from "@carbon/icons-react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { sections } from "./sections";

const previewGameTime = "1951-01-01T00:00:00";
const [gameDate, gameTime] = previewGameTime.split("T");

export function DashboardTopbar() {
  const segment = useSelectedLayoutSegment();
  const page = segment === "account" ? "Account" : sections.find(({ slug }) => slug === segment)?.label;

  return (
    <header className="flex h-10 items-stretch justify-between border-b">
      <div className="flex min-w-0 items-stretch">
        <div className="grid w-10 shrink-0 place-items-center">
          <span
            role="img"
            aria-label="Logos"
            className="size-4.5 bg-current text-muted-foreground"
            style={{ mask: "url('/icon.svg') center / contain no-repeat" }}
          />
        </div>
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground pl-0.5"
        >
          <Button
            type="button"
            variant="ghost"
            className="font-normal text-breadcrumb-foreground"
            aria-label="Starship program switcher"
          >
            Starship
            <ChevronDown className="size-3 pt-px" aria-hidden="true" />
          </Button>
          <span aria-hidden="true" className="cursor-default select-none">/</span>
          {segment === null ? (
            <span
              aria-current="page"
              className="cursor-default px-2.5 text-breadcrumb-foreground select-none"
            >
              Dashboard
            </span>
          ) : (
            <Link
              href="/dashboard"
              className="px-2.5 text-[#126bfe] underline-offset-4 hover:underline"
            >
              Dashboard
            </Link>
          )}
          {page && (
            <>
              <span aria-hidden="true" className="cursor-default select-none">/</span>
              <span
                aria-current="page"
                className="cursor-default truncate px-2.5 text-breadcrumb-foreground select-none"
              >
                {page}
              </span>
            </>
          )}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-2 pr-1">
        <time
          dateTime={previewGameTime}
          title="KSP RSS game time preview"
          className="flex flex-col items-end gap-x-2 whitespace-nowrap text-sm leading-tight tabular-nums text-muted-foreground sm:flex-row sm:items-center"
        >
          <span>{gameDate}</span>
          <span className="text-breadcrumb-foreground">{gameTime}</span>
        </time>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Server"
          title="Server"
        >
          <BareMetalServer className="size-4.5" aria-hidden="true" />
        </Button>
        <Link
          href="/dashboard/account"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
          aria-label="Account"
          aria-current={segment === "account" ? "page" : undefined}
          title="Account"
        >
          <UserAvatar className="size-4.5" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
