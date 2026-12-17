"use client";

import { Search } from "@carbon/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { lab, overview, sectionHref, sections } from "@/lib/dashboard-sections";

const links = [overview, ...sections, lab];

export function DashboardNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex w-10 shrink-0 flex-col items-center border-r p-1 gap-px">
      {links.map(({ slug, label, icon: Icon }) => {
        const href = sectionHref(slug);

        return (
          <Fragment key={slug}>
            <Link
              href={href}
              className={buttonClassName("icon", slug === lab.slug ? "mt-auto" : undefined)}
              aria-label={label}
              aria-current={
                pathname === href ||
                (slug && pathname.startsWith(`${href}/`)) ||
                (slug === "catalog" && pathname.startsWith("/dashboard/infrastructure/"))
                  ? "page"
                  : undefined
              }
              title={label}
            >
              <Icon className="size-4.5" aria-hidden />
            </Link>
            {slug === overview.slug && (
              <Button type="button" size="icon" aria-label="Search" title="Search">
                <Search className="size-4.5" aria-hidden />
              </Button>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
