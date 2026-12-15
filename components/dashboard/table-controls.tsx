"use client";

import { Close, Column, Download, Filter, Hashtag, Search } from "@carbon/icons-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Button, mutedButtonClass } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { readParamList, updateSearchParams } from "@/lib/url-params";
import { cn } from "@/lib/utils";

export { readParamList, updateSearchParams };

export const actionStyle = mutedButtonClass;
export const filterPanelClass = "w-48 max-w-[calc(50vw-12px)]";

export const referenceColumn = {
  key: "reference",
  label: "Ref",
  icon: <Hashtag aria-hidden />,
  cell: (row: { reference: string }) => (
    <code className="text-[13px] text-breadcrumb-foreground">{row.reference}</code>
  ),
} as const;

export type FilterIcon = ComponentType<{ "aria-hidden"?: boolean }>;

export type TableFilterItem = {
  label: string;
  icon: FilterIcon;
  value: string;
  clear: () => void;
  options: ReactNode;
};

export function useUrlQuery(param = "q") {
  const urlValue = useSearchParams().get(param) ?? "";
  const [value, setValue] = useState(urlValue);

  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get(param) ?? "";
    if (urlValue === current) setValue(urlValue);
  }, [urlValue, param]);

  function setQuery(next: string) {
    setValue(next);
    updateSearchParams({ [param]: next });
  }

  return [value, setQuery] as const;
}

export function useHiddenColumns<T extends { key: string }>(columns: readonly T[]) {
  const searchParams = useSearchParams();
  type Key = T["key"];
  const hidden = useMemo(() => {
    const validKeys = new Set(columns.map(column => column.key));
    const raw = readParamList(searchParams, "hide").filter((key): key is Key => validKeys.has(key));
    // Never allow URL tampering to hide every column.
    return raw.length < columns.length ? raw : [];
  }, [columns, searchParams]);
  const visible = useMemo(
    () => columns.filter(column => !hidden.includes(column.key)),
    [columns, hidden],
  );
  const setHidden = (next: Key[]) => updateSearchParams({ hide: next });
  return [hidden, setHidden, visible] as const;
}

export function formatRowTitle<T>(row: T, columns: readonly { key: keyof T }[]) {
  return columns.map(column => row[column.key]).filter(Boolean).join(" · ");
}

export function checkboxFilterOptions<T extends string>(
  items: readonly T[],
  selected: readonly T[],
  setSelected: (next: T[]) => void,
) {
  return [...new Set(items)].map(item => (
    <DropdownMenuCheckboxItem key={item} checked={selected.includes(item)}
      onCheckedChange={checked => setSelected(checked ? [...selected, item] : selected.filter(value => value !== item))}>
      {item}
    </DropdownMenuCheckboxItem>
  ));
}

export function checkboxFilter<T extends string>(
  label: string,
  icon: FilterIcon,
  items: readonly T[],
  selected: readonly T[],
  setSelected: (next: T[]) => void,
): TableFilterItem {
  return {
    label,
    icon,
    value: selected.join(", "),
    clear: () => setSelected([]),
    options: checkboxFilterOptions(items, selected, setSelected),
  };
}

export function TableSearch({ label, query, setQuery }: {
  label: string;
  query: string;
  setQuery: (value: string) => void;
}) {
  const searchInput = useRef<HTMLInputElement>(null);
  return (
    <div className="relative flex h-8 w-52 min-w-0 items-center rounded-xs border border-transparent bg-muted bg-clip-padding text-sm has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ring">
      <Search aria-hidden className="pointer-events-none absolute left-2 text-breadcrumb-foreground" />
      <input ref={searchInput} type="search" aria-label={label} placeholder="Search"
        value={query} onChange={event => setQuery(event.target.value)}
        className="h-full w-full min-w-0 pl-8 pr-1 outline-none [&::-webkit-search-cancel-button]:hidden" />
      {query && (
        <Button size="icon" aria-label="Clear search" className="mr-0.5 size-6 text-breadcrumb-foreground hover:bg-muted-active"
          onClick={() => {
            setQuery("");
            searchInput.current?.focus();
          }}>
          <Close aria-hidden />
        </Button>
      )}
    </div>
  );
}

export function TableToolbar({ searchLabel, query, setQuery, filters, leading, trailing }: {
  searchLabel: string;
  query: string;
  setQuery: (value: string) => void;
  filters: TableFilterItem[];
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  const [editing, setEditing] = useState("");
  const activeCount = filters.filter(item => item.value).length;

  return (
    <div className="my-3 grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1 max-sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="flex min-w-0 items-center gap-1">
        <TableSearch label={searchLabel} query={query} setQuery={setQuery} />
        {leading}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="muted" className={cn("max-[540px]:w-8 max-[540px]:px-0", activeCount > 0 && "bg-muted-active")} />}
            aria-label={activeCount > 0 ? `Filters (${activeCount} active)` : "Filters"}
            title="Filters">
            <Filter aria-hidden /><span className="max-[540px]:sr-only">Filters</span>
          </DropdownMenuTrigger>
          {/* Reserve space for the 192px submenu and its gap. */}
          <DropdownMenuContent className={filterPanelClass}
            collisionPadding={{ left: 6, right: 200, top: 6, bottom: 6 }}>
            {filters.map(({ label, icon: Icon, options }) => (
              <DropdownMenuSub key={label}>
                <DropdownMenuSubTrigger className="max-[360px]:gap-1 max-[360px]:px-1">
                  <Icon aria-hidden />{label}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className={filterPanelClass} sideOffset={8}>
                  {options}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap gap-1 empty:hidden max-sm:col-span-full max-sm:row-start-2">
        {filters.map(({ label, value, options, clear }) => {
          if (!value && editing !== label) return null;
          const trigger = (
            <Button variant="muted" className="min-w-0 rounded-r-none border-r-0 pr-1 text-breadcrumb-foreground"
              aria-label={`Edit ${label} filter, ${value || "Any"}`} title={`${label}: ${value || "Any"}`}>
              <span className="truncate">{label}: <span className="text-foreground">{value || "Any"}</span></span>
            </Button>
          );
          return (
            <div key={label} className="flex max-w-full">
              <DropdownMenu onOpenChange={open => setEditing(open ? label : "")}>
                <DropdownMenuTrigger render={trigger} />
                <DropdownMenuContent className={filterPanelClass}>
                  {options}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="muted" size="icon" className="w-7 rounded-l-none border-l-0 text-breadcrumb-foreground"
                aria-label={`Remove ${label} filter`} onClick={clear}>
                <Close aria-hidden className="size-3.5" />
              </Button>
            </div>
          );
        })}
      </div>
      {trailing && (
        <div className="col-start-3 row-start-1 flex items-center gap-1">
          {trailing}
        </div>
      )}
    </div>
  );
}

export function TableActions<K extends string>({ columns, hidden, setHidden, onExport, disabled }: {
  columns: { key: K; label: string }[];
  hidden: K[];
  setHidden: (keys: K[]) => void;
  onExport: () => void;
  disabled: boolean;
}) {
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="muted" size="icon" />}
          aria-label="Configure columns" title="Configure columns">
          <Column aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {columns.map(({ key, label }) => (
            <DropdownMenuCheckboxItem key={key} checked={!hidden.includes(key)}
              disabled={hidden.length === columns.length - 1 && !hidden.includes(key)}
              onCheckedChange={checked => setHidden(checked ? hidden.filter(item => item !== key) : [...hidden, key])}>
              {label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="muted" size="icon" aria-label="Export CSV" title="Export matching rows as CSV"
        disabled={disabled} onClick={onExport}>
        <Download aria-hidden />
      </Button>
    </>
  );
}
