"use client";

import { Building, Category, LetterAa, Location, Rocket, Time } from "@carbon/icons-react";
import { useSearchParams } from "next/navigation";
import { Table, type TableColumn } from "@/components/ui/table";
import { sectionHref } from "@/lib/dashboard-sections";
import { exportTableCsv } from "@/lib/download-csv";
import { gameTime, infrastructure, operations } from "@/lib/flight-plan";
import { DashboardHeading } from "./dashboard-heading";
import {
  checkboxFilter, formatRowTitle, readParamList, referenceColumn, TableActions, TableToolbar,
  updateSearchParams, useHiddenColumns, useUrlQuery, type FilterIcon,
} from "./table-controls";

type RecordRow = { reference: string };
type FilterField<T> = {
  key: keyof T & string;
  label: string;
  icon: FilterIcon;
};

export type OperationRow = {
  reference: string;
  name: string;
  vehicle: string;
  pad: string;
  date: string;
};

const flights: OperationRow[] = operations.map(row => ({
  reference: row.reference,
  name: row.name,
  vehicle: row.vehicle,
  pad: row.pad,
  date: gameTime(row.launch),
}));

export const operationColumns: TableColumn<OperationRow>[] = [
  referenceColumn,
  { key: "name", label: "Operation", minWidth: 120, icon: <LetterAa aria-hidden />, cell: row => <span className="font-medium">{row.name}</span> },
  { key: "vehicle", label: "Vehicle", icon: <Rocket aria-hidden />, cell: row => row.vehicle },
  { key: "pad", label: "Launch pad", minWidth: 116, icon: <Building aria-hidden />, cell: row => row.pad },
  { key: "date", label: "Launch UT", minWidth: 132, icon: <Time aria-hidden />, cell: row => <time className="tabular-nums text-breadcrumb-foreground">{row.date}</time> },
];

const operationFilters: FilterField<OperationRow>[] = [
  { key: "vehicle", label: "Vehicle", icon: Rocket },
  { key: "pad", label: "Launch pad", icon: Building },
];

const facilityColumns: TableColumn<typeof infrastructure[number]>[] = [
  { key: "reference", label: "Facility", minWidth: 162, icon: <Building aria-hidden />, cell: row => <span className="font-medium">{row.reference}</span> },
  { key: "type", label: "Type", icon: <Category aria-hidden />, cell: row => row.type },
  { key: "site", label: "Site", minWidth: 144, icon: <Location aria-hidden />, cell: row => row.site },
];

const facilityFilters: FilterField<typeof infrastructure[number]>[] = [
  { key: "type", label: "Type", icon: Category },
  { key: "site", label: "Site", icon: Location },
];

function ProgramTable<T extends RecordRow>({ label, columns, rows, rowHref, filterFields }: {
  label: string;
  columns: TableColumn<T>[];
  rows: T[];
  filterFields: FilterField<T>[];
  rowHref?: (row: T) => string;
}) {
  const searchParams = useSearchParams();
  const [query, setQuery] = useUrlQuery();
  const selected = Object.fromEntries(
    filterFields.map(({ key }) => [key, readParamList(searchParams, key)]),
  ) as Partial<Record<keyof T & string, string[]>>;
  const [hidden, setHidden, visible] = useHiddenColumns(columns);
  const search = query.trim().toLowerCase();
  const results = rows.filter(row =>
    filterFields.every(({ key }) => {
      const values = selected[key];
      return !values?.length || values.includes(String(row[key]));
    }) &&
    (!search || columns.some(column => String(row[column.key]).toLowerCase().includes(search)))
  );

  const filters = filterFields.map(({ key, label: fieldLabel, icon }) =>
    checkboxFilter(
      fieldLabel,
      icon,
      rows.map(row => String(row[key])),
      selected[key] ?? [],
      next => updateSearchParams({ [key]: next }),
    )
  );

  return (
    <section>
      <DashboardHeading>{label}</DashboardHeading>
      <TableToolbar
        searchLabel={`Search ${label.toLowerCase()}`}
        query={query}
        setQuery={setQuery}
        filters={filters}
        trailing={(
          <TableActions
            columns={columns}
            hidden={hidden}
            setHidden={setHidden}
            disabled={!results.length}
            onExport={() => exportTableCsv(`${label.toLowerCase()}.csv`, columns, results)}
          />
        )}
      />
      <Table
        label={label}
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

export function Operations() {
  return (
    <ProgramTable
      label="Operations"
      rows={flights}
      columns={operationColumns}
      filterFields={operationFilters}
      rowHref={row => sectionHref("operations", row.reference)}
    />
  );
}

export function Infrastructure() {
  return (
    <ProgramTable
      label="Infrastructure"
      rows={infrastructure}
      columns={facilityColumns}
      filterFields={facilityFilters}
      rowHref={row => sectionHref("infrastructure", row.reference)}
    />
  );
}
