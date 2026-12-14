"use client";

import {
  BareMetalServer,
  ChevronDown,
  Logout,
  Moon,
  Notification,
  Renew,
  Settings,
  Sun,
  User,
} from "@carbon/icons-react";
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
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useConnection } from "./connection";

const currentProgram = "Starship";
const programs = [
  currentProgram,
  "Artemis",
  "Apollo",
  "Gemini",
  "Space Shuttle",
  "Soyuz",
  "New Glenn",
];

const connectionFields = [
  { key: "computerName", label: "Sim computer" },
  { key: "ipAddress", label: "IP address" },
  { key: "ping", label: "Ping" },
  { key: "uptime", label: "Uptime" },
  { key: "krpcVersion", label: "kRPC version" },
  { key: "kspVersion", label: "KSP version" },
] as const;

const exampleEvents = [
  { title: "Connection successful", detail: "kRPC handshake with STARSHIP-SIM completed.", ageMinutes: 2 },
  { title: "Import completed", detail: "The Starship vehicle manifest is ready to review.", ageMinutes: 8 },
];

const panelClass = "mt-2 max-w-[calc(100vw-1rem)] rounded-xs bg-topbar-menu p-1 ring-0";
const menuItemClass = "flex h-8 cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-0 text-left text-sm font-normal text-breadcrumb-foreground outline-hidden select-none hover:bg-topbar-menu-highlight hover:text-foreground focus:bg-topbar-menu-highlight focus:text-foreground not-data-[variant=destructive]:focus:**:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0";

export function ProgramMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${currentProgram} program switcher`}
        render={<Button className="font-normal text-breadcrumb-foreground" />}
      >
        {currentProgram}
        <ChevronDown className="size-3 pt-px" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent sideOffset={0} className={`${panelClass} w-68`}>
        <DropdownMenuGroup aria-label="Space programs">
          {programs.map((name) => (
            <DropdownMenuItem
              key={name}
              className={`${menuItemClass} aria-[current=true]:text-foreground`}
              aria-current={name === currentProgram ? "true" : undefined}
            >
              {name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationsMenu() {
  return (
    <Popover>
      <PopoverTrigger aria-label="Notifications" title="Notifications" render={<Button size="icon" />}>
        <Notification className="size-4.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent aria-label="Notifications" align="end" sideOffset={0} className={`${panelClass} w-88 gap-0`}>
        <ul className="divide-y divide-border">
          {exampleEvents.map(({ title, detail, ageMinutes }) => (
            <li key={title} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 px-2.5 py-2.5">
              <p className="text-left text-sm font-medium text-breadcrumb-foreground">{title}</p>
              <time dateTime={`PT${ageMinutes}M`} className="whitespace-nowrap text-right text-xs tabular-nums text-muted-foreground">
                {ageMinutes} min ago
              </time>
              <p className="col-span-2 mt-0.5 text-left text-xs text-muted-foreground">{detail}</p>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function ServerMenu() {
  const { connected, details, reloadConnection } = useConnection();
  const status = connected ? "Connected" : "Disconnected";
  const statusColor = connected ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400";

  return (
    <Popover>
      <PopoverTrigger
        aria-label={`Server: ${status}`}
        title={`Server: ${status}`}
        render={<Button size="icon" className="relative" />}
      >
        <BareMetalServer className="size-4.5" aria-hidden="true" />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 right-1 size-1.5 rounded-full bg-current ${statusColor}`}
        />
      </PopoverTrigger>
      <PopoverContent
        aria-label="Connection"
        align="end"
        sideOffset={0}
        className={`${panelClass} w-72 gap-0.5`}
        initialFocus={(interaction) => interaction === "keyboard"}
      >
        <button
          type="button"
          className={`${menuItemClass} w-full`}
          onClick={reloadConnection}
        >
          <Renew className="size-4.5" aria-hidden="true" />
          Reload Connection
        </button>
        <PopoverClose
          className={`${menuItemClass} w-full`}
          nativeButton={false}
          render={<Link href="/dashboard/lab" />}
        >
          <Settings className="size-4.5" aria-hidden="true" />
          Connection Settings
        </PopoverClose>
        <hr className="mx-px my-px h-px border-0 bg-border mt-1" />
        <dl className="whitespace-nowrap">
          <div className="flex h-8 items-center justify-between gap-2 px-2.5">
            <dt className="text-breadcrumb-foreground">Connection</dt>
            <dd className={statusColor}>{connected ? "OK" : "KO"}</dd>
          </div>
          {connectionFields.map(({ key, label }) => (
            <div key={key} className="flex h-8 items-center justify-between gap-2 px-2.5">
              <dt className="shrink-0 text-breadcrumb-foreground">{label}</dt>
              <dd
                className="min-w-0 truncate text-right text-muted-foreground"
                title={details?.[key]}
                aria-label={details ? undefined : "Unavailable"}
              >
                {details?.[key] ?? "—"}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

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
      <DropdownMenuContent align="end" sideOffset={0} className={`${panelClass} w-56`}>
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
