"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Button } from "@/components/ui/button";
import { account, lab, sections } from "@/lib/dashboard-sections";
import { AccountMenu } from "./account-menu";
import { NotificationsMenu } from "./notifications-menu";
import { ProgramMenu } from "./program-menu";
import { ServerMenu } from "./server-menu";

const previewGameTime = "1951-01-01T00:00:00";
const [gameDate, gameTime] = previewGameTime.split("T");
const breadcrumbPages = [...sections, account, lab];
const currentPageClassName = "cursor-default px-2.5 text-breadcrumb-foreground select-none";

function BreadcrumbSeparator() {
  return <span aria-hidden="true" className="cursor-default select-none">/</span>;
}

export function DashboardTopbar() {
  const segment = useSelectedLayoutSegment();
  const page = breadcrumbPages.find(({ slug }) => slug === segment);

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
          className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground pl-1"
        >
          <ProgramMenu />
          <BreadcrumbSeparator />
          {segment === null ? (
            <span aria-current="page" className={currentPageClassName}>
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
              <BreadcrumbSeparator />
              <span aria-current="page" className={`${currentPageClassName} truncate`}>
                {page.label}
              </span>
            </>
          )}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 pl-2 pr-1">
        <Button type="button" className="font-normal text-breadcrumb-foreground" title="KSP RSS game time preview">
          <time
            dateTime={previewGameTime}
            className="flex flex-col items-end gap-x-2 leading-none tabular-nums sm:flex-row sm:items-center"
          >
            <span>{gameDate}</span>
            <span>{gameTime}</span>
          </time>
        </Button>
        <ServerMenu />
        <NotificationsMenu />
        <AccountMenu current={segment === account.slug} />
      </div>
    </header>
  );
}
