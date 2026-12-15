"use client";

import { Add, Calendar, Category, LetterAa, RecentlyViewed } from "@carbon/icons-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Table, type TableColumn } from "@/components/ui/table";
import { day } from "@/lib/flight-plan";
import { categories, exportVehicles, mergeVehicleRows, type Vehicle } from "@/lib/vehicles";
import { DashboardHeading } from "./dashboard-heading";
import {
  checkboxFilter, referenceColumn, TableActions, TableToolbar, type TableFilterItem,
} from "./table-controls";
import { useVehicles } from "./use-vehicles";

const dateFields = [
  { key: "createdAt", label: "Created at", minWidth: 112, icon: Calendar },
  { key: "modifiedAt", label: "Last modified", minWidth: 132, icon: RecentlyViewed },
] as const;
const periods = [7, 30, 90, 365];

const columns: TableColumn<Vehicle>[] = [
  referenceColumn,
  {
    key: "family", label: "Name", minWidth: 96, icon: <LetterAa aria-hidden />,
    cell: row => <span className="font-medium">{row.family}</span>,
  },
  { key: "category", label: "Category", minWidth: 104, icon: <Category aria-hidden />, cell: row => row.category },
  ...dateFields.map(({ key, label, minWidth, icon: Icon }) => ({
    key, label, minWidth, icon: <Icon aria-hidden />,
    cell: (row: Vehicle) => <time className="tabular-nums text-breadcrumb-foreground">{row[key]}</time>,
  })),
];

export function Vehicles() {
  const { rows, save, message } = useVehicles();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Vehicle["category"][]>([]);
  const [dates, setDates] = useState({ createdAt: 0, modifiedAt: 0 });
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
  const today = Math.floor(Date.now() / day);
  const results = rows.filter(row =>
    (!selected.length || selected.includes(row.category)) &&
    dateFields.every(({ key }) => {
      if (!dates[key]) return true;
      const age = today - Date.parse(row[key]) / day;
      return age >= 0 && age < dates[key];
    }) &&
    (!search || [row.family, row.reference, row.category].some(value => value.toLowerCase().includes(search)))
  );

  const filters: TableFilterItem[] = [
    checkboxFilter("Category", Category, categories, selected, setSelected),
    ...dateFields.map(({ key, label, icon }) => ({
      label, icon, value: dates[key] ? `Last ${dates[key]} days` : "",
      clear: () => setDates(prev => ({ ...prev, [key]: 0 })),
      options: (
        <DropdownMenuRadioGroup aria-label={label} value={dates[key]}
          onValueChange={days => setDates(prev => ({ ...prev, [key]: days }))}>
          <DropdownMenuRadioItem value={0} closeOnClick>Any time</DropdownMenuRadioItem>
          {periods.map(days => (
            <DropdownMenuRadioItem key={days} value={days} closeOnClick>
              Last {days} days
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      ),
    })),
  ];

  const createButton = (
    <Popover open={creating} onOpenChange={setCreating}>
      <PopoverTrigger render={<Button variant="muted" className="max-[540px]:w-8 max-[540px]:px-0" />} title="New vehicle family">
        <Add aria-hidden /><span className="max-[540px]:sr-only">New</span>
      </PopoverTrigger>
      <PopoverContent align="start" className="gap-2.5 p-4">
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
          <Button type="submit" variant="muted" className="justify-self-end">Create</Button>
        </form>
      </PopoverContent>
    </Popover>
  );

  return (
    <section>
      <DashboardHeading>Catalog</DashboardHeading>
      <TableToolbar
        searchLabel="Search vehicles"
        query={query}
        setQuery={setQuery}
        filters={filters}
        leading={createButton}
        trailing={(
          <TableActions columns={columns} hidden={hidden} setHidden={setHidden}
            disabled={!results.length} onExport={() => exportVehicles(results)} />
        )}
      />
      {message && <p role="status" className="mb-3 text-sm text-breadcrumb-foreground">{message}</p>}
      <Table label="Catalog" rows={results} columns={visible} rowKey={row => row.reference} rowTitle={row => row.family}
        filterKey={JSON.stringify([search, selected, dates])}
        rowHref={row => `/dashboard/catalog/${encodeURIComponent(row.reference)}`} />
    </section>
  );
}
