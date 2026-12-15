"use client";

import { ArrowDown, ArrowUp, ArrowsVertical, ChevronLeft, ChevronRight } from "@carbon/icons-react";
import Link from "next/link";
import { useRef, useState, type Key, type ReactNode } from "react";
import { Button } from "./button";

const minimumColumnWidth = 80;
const defaultColumnWidth = 144;
const resizeStep = 12;
const pageSizes = [5, 10, 25, 50];

function measureColumns(header: HTMLTableRowElement) {
  const widths: Record<string, number> = {};
  for (const cell of header.cells) {
    widths[cell.dataset.column!] = cell.getBoundingClientRect().width;
  }
  return widths;
}

export type TableColumn<T> = {
  key: keyof T & string;
  label: string;
  icon?: ReactNode;
  cell: (row: T) => ReactNode;
};

type TableProps<T> = {
  label: string;
  filterKey?: string;
  rows: T[];
  rowKey: (row: T) => Key;
  rowHref?: (row: T) => string;
  columns: TableColumn<T>[];
};

export function Table<T>({ label, filterKey, rows, rowKey, rowHref, columns }: TableProps<T>) {
  const [sort, setSort] = useState<{ key: keyof T; descending: boolean }>();
  const [pageSize, setPageSize] = useState(10);
  const [pagination, setPagination] = useState({ filterKey, page: 1 });
  const [widths, setWidths] = useState<Record<string, number>>();
  const [resizing, setResizing] = useState<string>();
  const header = useRef<HTMLTableRowElement>(null);
  const drag = useRef<{ pointerId: number; x: number; widths: Record<string, number> }>(null);
  const tableWidth = widths && columns.reduce((total, { key }) => total + (widths[key] ?? defaultColumnWidth), 0);
  const active = sort && columns.some(column => column.key === sort.key);
  const ordered = active ? [...rows].sort((a, b) =>
    String(a[sort.key]).localeCompare(String(b[sort.key]), undefined, { numeric: true }) *
      (sort.descending ? -1 : 1)
  ) : rows;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = pagination.filterKey === filterKey ? Math.min(pagination.page, pageCount) : 1;
  const start = (page - 1) * pageSize;
  const visibleRows = ordered.slice(start, start + pageSize);

  function goToPage(page: number) {
    setPagination({ filterKey, page });
  }

  if (pagination.filterKey !== filterKey || pagination.page !== page) {
    goToPage(page);
  }

  function cycleSort(key: keyof T) {
    if (sort?.key !== key) setSort({ key, descending: false });
    else if (!sort.descending) setSort({ key, descending: true });
    else setSort(undefined);
    goToPage(1);
  }

  function resizeColumn(key: string, start: Record<string, number>, delta: number) {
    setWidths(previous => ({
      ...previous,
      ...start,
      [key]: Math.max(minimumColumnWidth, start[key] + delta),
    }));
  }

  return (
    <>
      <div className="overflow-x-auto rounded-xs border">
        <table aria-label={label} className="w-full text-left text-sm whitespace-nowrap"
          style={widths && { width: tableWidth, tableLayout: "fixed" }}>
          {widths && (
            <colgroup>
              {columns.map(({ key }) => <col key={key} style={{ width: widths[key] ?? defaultColumnWidth }} />)}
            </colgroup>
          )}
          <thead className="border-b bg-muted/75 text-breadcrumb-foreground">
            <tr ref={header} className="divide-x">
              {columns.map(({ key, label, icon }) => {
                const sorted = sort?.key === key;
                const Icon = !sorted ? ArrowsVertical : sort.descending ? ArrowDown : ArrowUp;
                return (
                  <th key={key} data-column={key} scope="col" className="relative p-0 text-[13px] font-medium"
                    aria-sort={sorted ? sort.descending ? "descending" : "ascending" : undefined}>
                    <button type="button" onClick={() => cycleSort(key)}
                      className="group flex h-8 w-full cursor-pointer items-center gap-1.5 px-3 hover:text-foreground focus-visible:-outline-offset-1 [&>svg]:shrink-0">
                      {icon}<span className="truncate">{label}</span>
                      <Icon aria-hidden className={sorted ? "size-3.5" : "size-3.5 opacity-0 group-hover:opacity-70 group-focus-visible:opacity-70"} />
                    </button>
                    <div
                      role="separator" aria-orientation="vertical" aria-label={`Resize ${label} column`}
                      aria-valuemin={minimumColumnWidth} aria-valuenow={widths?.[key]}
                      title={`Resize ${label} column`} tabIndex={0}
                      className={`absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none select-none after:absolute after:inset-y-0 after:right-0 after:w-px hover:after:bg-ring focus-visible:-outline-offset-1 ${resizing === key ? "after:bg-ring" : ""}`}
                      onPointerDown={event => {
                        if (event.button !== 0 || drag.current || !header.current) return;
                        event.currentTarget.focus({ preventScroll: true });
                        event.currentTarget.setPointerCapture(event.pointerId);
                        drag.current = { pointerId: event.pointerId, x: event.clientX, widths: measureColumns(header.current) };
                        setResizing(key);
                      }}
                      onPointerMove={event => {
                        const start = drag.current;
                        if (!start || start.pointerId !== event.pointerId) return;
                        const delta = event.clientX - start.x;
                        if (delta || widths) resizeColumn(key, start.widths, delta);
                      }}
                      onLostPointerCapture={event => {
                        if (drag.current?.pointerId !== event.pointerId) return;
                        drag.current = null;
                        setResizing(undefined);
                      }}
                      onKeyDown={event => {
                        if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || !header.current) return;
                        event.preventDefault();
                        resizeColumn(key, measureColumns(header.current), event.key === "ArrowRight" ? resizeStep : -resizeStep);
                      }}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/75">
            {visibleRows.map((row) => (
              <tr key={rowKey(row)} className="relative divide-x divide-border/75 hover:bg-muted/50">
                {columns.map((column, index) => {
                  const content = widths
                    ? <div className="truncate">{column.cell(row)}</div>
                    : column.cell(row);
                  return (
                    <td key={column.key} className="h-9 px-3">
                      {rowHref && index === 0 ? (
                        <Link href={rowHref(row)} aria-label={`Open ${String(rowKey(row))}`}
                          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-1 focus-visible:after:-outline-offset-1 focus-visible:after:outline-ring">
                          {content}
                        </Link>
                      ) : content}
                    </td>
                  );
                })}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={columns.length} className="py-8 text-center text-muted-foreground">
                  <span role="status">No results</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <nav aria-label={`${label} pagination`} className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-sm text-breadcrumb-foreground tabular-nums">
        <span role="status">{rows.length ? `${start + 1}–${start + visibleRows.length} of ${rows.length}` : "0 results"}</span>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            Rows per page
            <select value={pageSize} className="h-8 rounded-xs bg-muted px-2 text-foreground dark:scheme-dark"
              onChange={event => {
                setPageSize(Number(event.target.value));
                goToPage(1);
              }}>
              {pageSizes.map(size => <option key={size}>{size}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <Button size="icon" aria-label="Previous page" disabled={page === 1} onClick={() => goToPage(page - 1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <span className="whitespace-nowrap">Page {page} of {pageCount}</span>
            <Button size="icon" aria-label="Next page" disabled={page === pageCount} onClick={() => goToPage(page + 1)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>
      </nav>
    </>
  );
}
