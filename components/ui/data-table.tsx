"use client";

import { ArrowsVertical, ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight } from "@carbon/icons-react";
import { useState, type ReactNode } from "react";
import { Button } from "./button";

type Column<T> = {
  label: string;
  key: keyof T;
  numeric?: boolean;
  render?: (row: T) => ReactNode;
};

export function DataTable<T>({ label, columns, rows, rowKey, filter }: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  filter?: string;
}) {
  const [sort, setSort] = useState<{ key: keyof T; descending: boolean }>();
  const [size, setSize] = useState(10);
  const [position, setPosition] = useState({ filter, page: 1 });
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = position.filter === filter ? Math.min(position.page, pages) : 1;
  const goTo = (page: number) => setPosition({ filter, page });
  if (position.filter !== filter || page !== position.page) goTo(page);

  const ordered = sort ? [...rows].sort((a, b) =>
    String(a[sort.key]).localeCompare(String(b[sort.key]), undefined, { numeric: true }) *
      (sort.descending ? -1 : 1)
  ) : rows;
  const start = (page - 1) * size;
  const visible = ordered.slice(start, start + size);
  const firstPage = Math.max(1, Math.min(page - 1, pages - 2));

  return (
    <div className="overflow-hidden rounded-xs bg-background">
      <div className="overflow-x-auto">
        <table aria-label={label} className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="text-sm text-foreground">
            <tr>
              {columns.map(({ label, key, numeric }) => {
                const active = sort?.key === key;
                const Icon = !active ? ArrowsVertical : sort?.descending ? ArrowDown : ArrowUp;
                return (
                  <th key={label} aria-sort={active ? sort?.descending ? "descending" : "ascending" : undefined}
                    className="relative bg-muted/60 p-0 font-medium first:rounded-l-xs last:rounded-r-xs before:absolute before:inset-y-[30%] before:left-0 before:w-px before:bg-foreground/10 first:before:hidden">
                    <button className={`group flex h-9 w-full cursor-pointer items-center gap-1.5 px-3 whitespace-nowrap hover:text-foreground focus-visible:-outline-offset-2 ${numeric ? "flex-row-reverse" : ""}`}
                      onClick={() => {
                        setSort({ key, descending: active && !sort?.descending });
                        goTo(1);
                      }}>
                      {label}<Icon aria-hidden className={active ? "size-3.5" : "size-3.5 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60"} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="before:table-row before:h-1 after:table-row after:h-1">
            {visible.map(row => (
              <tr key={rowKey(row)} className="hover:[&>td]:bg-foreground/[0.093] dark:hover:[&>td]:bg-foreground/[0.102]">
                {columns.map(({ label, key, render, numeric }) => (
                  <td key={label} className={`h-9 px-3 whitespace-nowrap transition-colors first:rounded-l-xs last:rounded-r-xs ${numeric ? "text-right tabular-nums" : ""}`}>
                    {render ? render(row) : String(row[key])}
                  </td>
                ))}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={columns.length} className="p-6 text-center text-muted-foreground">No matching results</td></tr>}
          </tbody>
        </table>
      </div>
      <nav aria-label={`${label} pagination`} className="flex flex-wrap items-center gap-x-4 gap-y-1 min-h-9 py-1 pr-1.5 text-sm text-foreground/60 tabular-nums">
        <span aria-live="polite" className="mr-auto pl-3">
          {rows.length ? `${start + 1}–${start + visible.length} of ${rows.length}` : "0 results"}
        </span>
        <label className="flex items-center gap-2">
          Rows per page
          <span className="relative">
            <select value={size} onChange={event => {
              setSize(Number(event.target.value));
              goTo(1);
            }} className="h-7 cursor-pointer appearance-none rounded-xs bg-transparent pr-6 pl-2 text-inherit hover:text-foreground">
              {[5, 10, 25, 50, 100].map(value => <option key={value}>{value}</option>)}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-2 right-1.5 size-3" />
          </span>
        </label>
        <div className="flex items-center gap-0.5">
          <Button size="icon" className="size-7 text-inherit hover:bg-transparent active:bg-transparent" aria-label="Previous page" disabled={page === 1} onClick={() => goTo(page - 1)}>
            <ChevronLeft aria-hidden />
          </Button>
          {Array.from({ length: Math.min(3, pages) }, (_, index) => firstPage + index).map(number => (
            <Button key={number} aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined}
              className="h-7 min-w-7 px-1 text-sm text-inherit hover:bg-transparent active:bg-transparent aria-[current=page]:bg-transparent aria-[current=page]:text-foreground/80 aria-[current=page]:underline underline-offset-4"
              onClick={() => goTo(number)}>{number}</Button>
          ))}
          <Button size="icon" className="size-7 text-inherit hover:bg-transparent active:bg-transparent" aria-label="Next page" disabled={page === pages} onClick={() => goTo(page + 1)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </nav>
    </div>
  );
}
