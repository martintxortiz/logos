"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { sections } from "./sections";

export function DashboardNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex w-10 shrink-0 flex-col items-center border-r p-1 gap-px">
      {sections.map(({ slug, label, icon: Icon }) => {
        const href = slug ? `/dashboard/${slug}` : "/dashboard";

        return (
          <Link
            key={slug}
            href={href}
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label={label}
            aria-current={pathname === href ? "page" : undefined}
            title={label}
          >
            <Icon className="size-4.5" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
