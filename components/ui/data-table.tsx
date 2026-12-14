"use client";

import { ArrowsVertical, ArrowDown, ArrowUp } from "@carbon/icons-react";
import { useState, type ReactNode } from "react";

type Column<T> = {
  label: string;
  key: keyof T;
  render?: (row: T) => ReactNode;
};

export function DataTable<T>({ label, columns, rows, rowKey }: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
}) {
  const [sort, setSort] = useState<{ key: keyof T; descending: boolean }>();
  const ordered = sort ? [...rows].sort((a, b) =>
    String(a[sort.key]).localeCompare(String(b[sort.key]), undefined, { numeric: true }) *
      (sort.descending ? -1 : 1)
  ) : rows;

  return (
    <div className="overflow-x-auto rounded-xs border">
      <table aria-label={label} className="w-full text-left text-sm">
        <thead className="bg-muted/60 text-xs text-breadcrumb-foreground">
          <tr>
            {columns.map(({ label, key }) => {
              const active = sort?.key === key;
              const Icon = !active ? ArrowsVertical : sort?.descending ? ArrowDown : ArrowUp;
              return (
                <th key={label} aria-sort={active ? sort?.descending ? "descending" : "ascending" : undefined}
                  className="border-r font-medium last:border-0">
                  <button className="flex h-9 w-full cursor-pointer items-center gap-2 px-4 whitespace-nowrap hover:text-foreground focus-visible:outline-offset-[-2px]"
                    onClick={() => setSort({ key, descending: active && !sort?.descending })}>
                    {label}<Icon aria-hidden className="size-3.5 opacity-60" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {ordered.map(row => (
            <tr key={rowKey(row)} className="border-t hover:bg-muted/40">
              {columns.map(({ label, key, render }) => (
                <td key={label} className="h-14 border-r px-4 py-2 whitespace-nowrap last:border-0">
                  {render ? render(row) : String(row[key])}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={columns.length} className="border-t p-6 text-center text-muted-foreground">No matching results</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
