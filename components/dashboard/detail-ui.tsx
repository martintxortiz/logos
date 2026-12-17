"use client";

import { Tabs } from "@base-ui/react/tabs";
import { Checkmark, Copy, OverflowMenuHorizontal, TrashCan } from "@carbon/icons-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { updateSearchParams } from "@/lib/url-params";

export const SectionTabPanel = Tabs.Panel;

export function CopyReference({ value, label = "vehicle" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can fail in non-secure contexts; ignore quietly.
    }
  }

  return (
    <Button
      type="button" onClick={handleCopy}
      aria-label={`Copy ${label} ID: ${value}`} title={copied ? "Copied" : `Copy ${label} ID (${value})`}
      className="group h-7 min-w-0 max-w-full gap-1.5 px-2 pb-0 font-mono text-[13px] leading-normal font-normal text-muted-foreground [&>svg]:mt-0 [&>svg]:shrink-0"
    >
      <span className="truncate">{value}</span>
      {copied ? (
        <Checkmark aria-hidden className="size-3.5 text-green-600 dark:text-green-400" />
      ) : (
        <Copy aria-hidden className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      )}
    </Button>
  );
}

export function DetailDeleteMenu({ label, onDelete }: { label: string; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="More actions" title="More actions"
        render={<Button variant="muted" size="icon" className="ml-auto" />}>
        <OverflowMenuHorizontal aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <TrashCan aria-hidden />{label}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function useUrlTab<T extends string>(
  tabs: readonly { value: T }[],
  resetParams?: readonly string[],
) {
  const searchParams = useSearchParams();
  const defaultTab = tabs[0].value;
  const raw = searchParams.get("tab");
  const tab = tabs.some(item => item.value === raw) ? (raw as T) : defaultTab;

  function setTab(next: string) {
    const updates: Record<string, string> = { tab: next === defaultTab ? "" : next, page: "", sort: "", dir: "" };
    if (resetParams) for (const key of resetParams) updates[key] = "";
    updateSearchParams(updates);
  }

  return [tab, setTab] as const;
}

export function SectionTabs<T extends string>({ label, value, tabs, resetParams, onValueChange, className, children }: {
  label: string;
  value?: T;
  tabs: readonly { value: T; label: string; icon: ComponentType<{ "aria-hidden"?: boolean; className?: string }> }[];
  resetParams?: readonly string[];
  onValueChange?: (value: string) => void;
  className?: string;
  children: ReactNode;
}) {
  const [urlTab, setUrlTab] = useUrlTab(tabs, resetParams);
  const handleChange = onValueChange ?? setUrlTab;
  return (
    <Tabs.Root
      value={value ?? urlTab}
      onValueChange={next => handleChange(String(next))}
      className={className}
    >
      <Tabs.List aria-label={label} className="relative -mx-4 mt-2 flex shrink-0 gap-4 border-b px-4">
        {tabs.map(({ value: tabValue, label: tabLabel, icon: Icon }) => (
          <Tabs.Tab key={tabValue} value={tabValue}
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 px-0.5 text-sm text-muted-foreground transition-colors select-none hover:text-foreground focus-visible:-outline-offset-2 aria-selected:text-foreground">
            <Icon aria-hidden className="size-4" />{tabLabel}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute -bottom-px left-(--active-tab-left) h-0.5 w-(--active-tab-width) bg-foreground transition-[left,width] duration-200 motion-reduce:transition-none" />
      </Tabs.List>
      {children}
    </Tabs.Root>
  );
}
