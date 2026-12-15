"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClassName } from "@/components/ui/button";
import { lab, overview, sections } from "@/lib/dashboard-sections";

const links = [overview, ...sections, lab];

export function DashboardNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex w-10 shrink-0 flex-col items-center border-r p-1 gap-px">
      {links.map(({ slug, label, icon: Icon }) => {
        const href = slug ? `/dashboard/${slug}` : "/dashboard";

        return (
          <Link
            key={slug}
            href={href}
            className={buttonClassName("icon", slug === lab.slug ? "mt-auto" : undefined)}
            aria-label={label}
            aria-current={pathname === href || (slug && pathname.startsWith(`${href}/`)) ? "page" : undefined}
            title={label}
          >
            <Icon className="size-4.5" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
