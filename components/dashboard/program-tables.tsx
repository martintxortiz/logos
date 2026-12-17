"use client";

import { Building, Calendar, Category, Cube, LetterAa, Location, Time } from "@carbon/icons-react";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Table, type TableColumn } from "@/components/ui/table";
import { sectionHref } from "@/lib/dashboard-sections";
import { exportTableCsv } from "@/lib/download-csv";
import { facilityCategories, gameTime, infrastructure, operations, type Facility } from "@/lib/flight-plan";
import { readParamList, updateSearchParams } from "@/lib/url-params";
import {
  checkboxFilter, formatRowTitle, referenceColumn, TableActions, TableToolbar,
  useHiddenColumns, useUrlQuery, type FilterIcon,
} from "./table-controls";

type FilterField<T> = { key: keyof T & string; label: string; icon: FilterIcon; options?: readonly string[] };

export type OperationRow = {
  reference: string;
  name: string;
  vehicle: string;
  pad: string;
  date: string;
};

const flights: OperationRow[] = operations.map(({ launch, ...row }) => ({ ...row, date: gameTime(launch) }));

export const operationColumns: TableColumn<OperationRow>[] = [
  referenceColumn,
  { key: "name", label: "Operation", minWidth: 120, icon: <LetterAa aria-hidden />, cell: row => <span className="font-medium">{row.name}</span> },
  { key: "vehicle", label: "Vehicle", icon: <Cube aria-hidden />, cell: row => row.vehicle },
  { key: "pad", label: "Launch pad", minWidth: 116, icon: <Building aria-hidden />, cell: row => row.pad },
  { key: "date", label: "Launch UT", minWidth: 132, icon: <Time aria-hidden />, cell: row => <time className="tabular-nums text-breadcrumb-foreground">{row.date}</time> },
];

const operationFilters: FilterField<OperationRow>[] = [
  { key: "vehicle", label: "Vehicle", icon: Cube },
  { key: "pad", label: "Launch pad", icon: Building },
];

const facilityColumns: TableColumn<Facility>[] = [
  referenceColumn,
  { key: "name", label: "Name", minWidth: 144, icon: <LetterAa aria-hidden />, cell: row => <span className="font-medium">{row.name}</span> },
  { key: "category", label: "Category", minWidth: 104, icon: <Category aria-hidden />, cell: row => row.category },
  {
    key: "createdAt", label: "Created at", minWidth: 112, icon: <Calendar aria-hidden />,
    cell: row => <time className="tabular-nums text-breadcrumb-foreground">{row.createdAt}</time>,
  },
  { key: "site", label: "Site", minWidth: 144, icon: <Location aria-hidden />, cell: row => row.site },
];

const facilityFilters: FilterField<Facility>[] = [
  { key: "category", label: "Category", icon: Category, options: facilityCategories },
  { key: "site", label: "Site", icon: Location },
];

export function ProgramTable<T extends { reference: string }>({ label, columns, rows, rowHref, filterFields, create, loading }: {
  label: string;
  columns: TableColumn<T>[];
  rows: T[];
  filterFields: readonly FilterField<T>[];
  rowHref?: (row: T) => string | undefined;
  loading?: boolean;
  create?: { label: string; onClick: () => void };
}) {
  const searchParams = useSearchParams();
  const keyPrefix = label.toLowerCase();
  const [query, setQuery] = useUrlQuery(`${keyPrefix}Query`);
  const selected = useMemo(
    () =>
      Object.fromEntries(
        filterFields.map(({ key }) => [key, readParamList(searchParams, key)]),
      ) as Partial<Record<keyof T & string, string[]>>,
    [filterFields, searchParams],
  );
  const [hidden, setHidden, visible] = useHiddenColumns(columns, `${keyPrefix}Hidden`);
  const search = query.trim().toLowerCase();
  const results = useMemo(
    () =>
      rows.filter(row =>
        filterFields.every(({ key }) => !selected[key]?.length || selected[key]!.includes(String(row[key]))) &&
        (!search || columns.some(column => String(row[column.key]).toLowerCase().includes(search))),
      ),
    [rows, filterFields, selected, search, columns],
  );

  const filters = filterFields.map(({ key, label: fieldLabel, icon, options }) =>
    checkboxFilter(fieldLabel, icon, options ?? rows.map(row => String(row[key])), selected[key] ?? [], next => updateSearchParams({ [key]: next })),
  );

  return (
    <section>
      <TableToolbar
        searchLabel={`Search ${keyPrefix}`}
        query={query}
        setQuery={setQuery}
        filters={filters}
        create={create}
        disabled={loading}
        trailing={
          <TableActions
            columns={columns}
            hidden={hidden}
            setHidden={setHidden}
            disabled={!results.length}
            onExport={() => exportTableCsv(`${keyPrefix}.csv`, columns, results)}
          />
        }
      />
      <Table
        label={label}
        loading={loading}
        emptyMessage={!search && !filters.some(filter => filter.value) ? `No ${keyPrefix} yet` : undefined}
        rows={results}
        columns={visible}
        rowKey={row => row.reference}
        filterKey={JSON.stringify([search, selected])}
        rowHref={rowHref}
        rowTitle={row => formatRowTitle(row, visible)}
      />
    </section>
  );
}

export function OperationsTable() {
  return (
    <ProgramTable label="Operations" rows={flights} columns={operationColumns}
      filterFields={operationFilters} rowHref={row => sectionHref("operations", row.reference)} />
  );
}

export function Infrastructure() {
  return (
    <ProgramTable label="Infrastructure" rows={infrastructure} columns={facilityColumns}
      filterFields={facilityFilters} rowHref={row => sectionHref("infrastructure", row.reference)} />
  );
}
