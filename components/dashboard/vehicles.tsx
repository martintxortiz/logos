"use client";

import {
  Add, Calendar, Category, Close, Column, Download, Filter, Hashtag, LetterAa, RecentlyViewed, Search,
} from "@carbon/icons-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Table, type TableColumn } from "@/components/ui/table";
import { categories, exportVehicles, mergeVehicleRows, type Vehicle } from "@/lib/vehicles";
import { cn } from "@/lib/utils";
import { DashboardHeading } from "./dashboard-heading";
import { menuItemClass, panelClass, panelOffset } from "./topbar/menu-styles";
import { useVehicles } from "./use-vehicles";

const actionStyle = "bg-muted font-normal text-foreground hover:bg-muted-active aria-expanded:bg-muted-active";
const filterPanel = cn(panelClass, "w-48 max-w-[calc(50vw-12px)]");
const filterItem = cn(menuItemClass, "max-[360px]:gap-1 max-[360px]:px-1 data-popup-open:bg-topbar-menu-highlight data-popup-open:text-foreground");
const dateFields = [
  { key: "createdAt", label: "Created at", icon: Calendar },
  { key: "modifiedAt", label: "Last modified", icon: RecentlyViewed },
] as const;
const periods = [7, 30, 90, 365];

const columns: TableColumn<Vehicle>[] = [
  {
    key: "reference", label: "Ref", icon: <Hashtag aria-hidden />,
    cell: row => <code className="text-[13px] text-breadcrumb-foreground">{row.reference}</code>,
  },
  {
    key: "family", label: "Name", icon: <LetterAa aria-hidden />,
    cell: row => <span className="font-medium">{row.family}</span>,
  },
  { key: "category", label: "Category", icon: <Category aria-hidden />, cell: row => row.category },
  ...dateFields.map(({ key, label, icon: Icon }) => ({
    key, label, icon: <Icon aria-hidden />,
    cell: (row: Vehicle) => <time className="tabular-nums text-breadcrumb-foreground">{row[key]}</time>,
  })),
];

export function Vehicles() {
  const { rows, save, message } = useVehicles();
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Vehicle["category"][]>([]);
  const [dates, setDates] = useState({ createdAt: 0, modifiedAt: 0 });
  const [editing, setEditing] = useState("");
  const [hidden, setHidden] = useState<(keyof Vehicle)[]>([]);
  const [creating, setCreating] = useState(false);

  function createFamily(data: FormData) {
    const family = String(data.get("name") ?? "").trim();
    const category = String(data.get("category") ?? "");
    save(mergeVehicleRows(rows, [{ family, category }]));
    setQuery("");
    setSelected([]);
    setDates({ createdAt: 0, modifiedAt: 0 });
    setCreating(false);
  }

  const visible = columns.filter(column => !hidden.includes(column.key));
  const search = query.trim().toLowerCase();
  const today = Math.floor(Date.now() / 86_400_000);
  const results = rows.filter(row =>
    (!selected.length || selected.includes(row.category)) &&
    dateFields.every(({ key }) => {
      if (!dates[key]) return true;
      const age = today - Date.parse(row[key]) / 86_400_000;
      return age >= 0 && age < dates[key];
    }) &&
    [row.family, row.reference, row.category].some(value => value.toLowerCase().includes(search))
  );

  const filters = [
    {
      label: "Category", icon: Category, value: selected.join(", "), clear: () => setSelected([]),
      options: categories.map(item => (
        <DropdownMenuCheckboxItem key={item} className={menuItemClass} checked={selected.includes(item)}
          onCheckedChange={checked => setSelected(checked ? [...selected, item] : selected.filter(value => value !== item))}>
          {item}
        </DropdownMenuCheckboxItem>
      )),
    },
    ...dateFields.map(({ key, label, icon }) => ({
      label, icon, value: dates[key] ? `Last ${dates[key]} days` : "",
      clear: () => setDates({ ...dates, [key]: 0 }),
      options: (
        <DropdownMenuRadioGroup aria-label={label} value={dates[key]}
          onValueChange={days => setDates({ ...dates, [key]: days })}>
          <DropdownMenuRadioItem className={menuItemClass} value={0} closeOnClick>Any time</DropdownMenuRadioItem>
          {periods.map(days => (
            <DropdownMenuRadioItem key={days} className={menuItemClass} value={days} closeOnClick>
              Last {days} days
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      ),
    })),
  ];

  return (
    <section>
      <DashboardHeading>Catalog</DashboardHeading>
      <div className="my-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-1 max-sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="flex min-w-0 items-center gap-1">
          <div className="relative flex h-8 w-52 min-w-0 items-center rounded-xs border border-transparent bg-muted bg-clip-padding text-sm has-[input:focus-visible]:outline-1 has-[input:focus-visible]:outline-ring">
            <Search aria-hidden className="pointer-events-none absolute left-2 text-breadcrumb-foreground" />
            <input ref={searchInput} type="search" aria-label="Search vehicles" placeholder="Search"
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
          <Popover open={creating} onOpenChange={setCreating}>
            <PopoverTrigger render={<Button className={cn(actionStyle, "max-[540px]:w-8 max-[540px]:px-0")} />} title="New vehicle family">
              <Add aria-hidden /><span className="max-[540px]:sr-only">New</span>
            </PopoverTrigger>
            <PopoverContent align="start" className="rounded-xs p-4">
              <PopoverTitle>New vehicle family</PopoverTitle>
              <form action={createFamily} className="grid gap-3">
                <label className="grid gap-1">
                  Name
                  <input name="name" required pattern=".*\S.*" className="h-8 rounded-xs bg-muted px-2"
                    onChange={event => {
                      const name = event.target.value.trim().toLowerCase();
                      const duplicate = rows.some(row => row.family.toLowerCase() === name);
                      event.target.setCustomValidity(duplicate ? "This vehicle family already exists." : "");
                    }} />
                </label>
                <label className="grid gap-1">
                  Category
                  <select name="category" className="h-8 rounded-xs bg-muted px-2">
                    {categories.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <Button type="submit" className={`${actionStyle} justify-self-end`}>Create</Button>
              </form>
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button className={cn(actionStyle, "max-[540px]:w-8 max-[540px]:px-0")} />} title="Filters">
              <Filter aria-hidden /><span className="max-[540px]:sr-only">Filters</span>
            </DropdownMenuTrigger>
            {/* Reserve space for the 192px submenu and its gap. */}
            <DropdownMenuContent className={filterPanel} sideOffset={panelOffset}
              collisionPadding={{ left: 6, right: 200, top: 6, bottom: 6 }}>
              {filters.map(({ label, icon: Icon, options }) => (
                <DropdownMenuSub key={label}>
                  <DropdownMenuSubTrigger className={filterItem}>
                    <Icon aria-hidden />{label}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className={filterPanel} side="right" sideOffset={6}>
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
            const onOpenChange = (open: boolean) => setEditing(open ? label : "");
            const trigger = (
              <Button className={cn(actionStyle, "min-w-0 rounded-r-none border-r-0 pr-1 text-breadcrumb-foreground")}
                aria-label={`Edit ${label} filter, ${value}`} title={`${label}: ${value}`}>
                <span className="truncate">{label}: <span className="text-foreground">{value || "Any"}</span></span>
              </Button>
            );
            return (
              <div key={label} className="flex max-w-full">
                <DropdownMenu onOpenChange={onOpenChange}>
                  <DropdownMenuTrigger render={trigger} />
                  <DropdownMenuContent className={filterPanel} sideOffset={panelOffset}>
                    {options}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button size="icon" className={cn(actionStyle, "w-7 rounded-l-none border-l-0 text-breadcrumb-foreground")}
                  aria-label={`Remove ${label} filter`} onClick={clear}>
                  <Close aria-hidden className="size-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
        <div className="col-start-3 row-start-1 flex gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="icon" className={actionStyle} />}
              aria-label="Configure columns" title="Configure columns">
              <Column aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(panelClass, "w-48")} sideOffset={panelOffset}>
              {columns.map(({ key, label }) => (
                <DropdownMenuCheckboxItem key={key} className={menuItemClass} checked={!hidden.includes(key)}
                  disabled={visible.length === 1 && visible[0].key === key}
                  onCheckedChange={checked => setHidden(checked ? hidden.filter(item => item !== key) : [...hidden, key])}>
                  {label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="icon" className={actionStyle} aria-label="Export CSV" title="Export all matching vehicles as CSV"
            disabled={!results.length} onClick={() => exportVehicles(results)}>
            <Download aria-hidden />
          </Button>
        </div>
      </div>
      {message && <p role="status" className="mb-3 text-sm text-breadcrumb-foreground">{message}</p>}
      <Table label="Catalog" rows={results} columns={visible} rowKey={row => row.reference}
        filterKey={JSON.stringify([search, selected, dates])}
        rowHref={row => `/dashboard/catalog/${encodeURIComponent(row.reference)}`} />
    </section>
  );
}
