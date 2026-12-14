import { Logout, Moon, Settings, Sun, User } from "@carbon/icons-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { menuItemClass, panelClass, panelOffset } from "./menu-styles";

export function AccountMenu({ current }: { current: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const ThemeIcon = dark ? Sun : Moon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        title="Account"
        aria-current={current ? "page" : undefined}
        render={<Button size="icon" />}
      >
        <User className="size-4.5" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={panelOffset} className={cn(panelClass, "w-40")}>
        <DropdownMenuGroup aria-label="Account">
          <DropdownMenuItem className={menuItemClass} nativeButton={false} render={<Link href="/dashboard/account" />}>
            <Settings className="size-4.5" aria-hidden="true" />
            Settings
          </DropdownMenuItem>
          <DropdownMenuItem className={menuItemClass} onClick={() => setTheme(dark ? "light" : "dark")}>
            <ThemeIcon className="size-4.5" aria-hidden="true" />
            {dark ? "Light mode" : "Dark mode"}
          </DropdownMenuItem>
          <DropdownMenuItem className={menuItemClass} disabled>
            <Logout className="size-4.5" aria-hidden="true" />
            Log out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
