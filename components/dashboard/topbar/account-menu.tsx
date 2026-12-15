import { useAuthActions } from "@convex-dev/auth/react";
import { Logout, OverflowMenuHorizontal, Settings, User } from "@carbon/icons-react";
import { useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { rowClass } from "@/components/ui/menu-styles";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";

const themeOptions = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "dark-contrast", label: "High contrast dark" },
];

export function AccountMenu({ current }: { current: boolean }) {
  const { theme, setTheme } = useTheme();
  const { signOut } = useAuthActions();
  const user = useQuery(api.users.currentUser);
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account"
        title="Account"
        aria-current={current ? "page" : undefined}
        render={<Button size="icon" />}
      >
        <User className="size-4.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuGroup aria-label="Account">
          <DropdownMenuLabel className={cn(rowClass, "flex items-center gap-1.5 py-0 text-sm font-normal text-breadcrumb-foreground")}>
            <User className="size-4.5 shrink-0" aria-hidden />
            <span className="truncate">{user?.username ?? "—"}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger hideArrow>
              <OverflowMenuHorizontal className="size-4.5" aria-hidden />
              Theme
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent side="left" sideOffset={8} className="w-40">
              <DropdownMenuRadioGroup
                aria-label="Theme"
                value={theme}
                onValueChange={(value) => setTheme(String(value))}
              >
                {themeOptions.map(({ value, label }) => (
                  <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                    {label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem nativeButton={false} render={<Link href="/dashboard/account" />}>
            <Settings className="size-4.5" aria-hidden />
            Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={async () => {
              await signOut();
              router.push("/signin");
              router.refresh();
            }}
          >
            <Logout className="size-4.5" aria-hidden />
            Logout
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
