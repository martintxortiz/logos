"use client";

import { ArrowDown, ArrowUp, ArrowsVertical, ChevronDown, ChevronLeft, ChevronRight } from "@carbon/icons-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type Key, type ReactNode } from "react";
import { updateSearchParams } from "@/lib/url-params";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { ScrollArea } from "./scroll-area";

const minimumColumnWidth = 88;
const resizeStep = 12;
const pageSizes = [5, 10, 25, 50];
const pagerButtonClass =
  "size-7 text-muted-foreground hover:bg-transparent hover:text-foreground active:bg-transparent";

export type TableColumn<T> = {
  key: keyof T & string;
  label: string;
  minWidth?: number;
  icon?: ReactNode;
  cell: (row: T) => ReactNode;
};

type TableProps<T> = {
  label: string;
  filterKey?: string;
  rows: T[];
  rowKey: (row: T) => Key;
  rowHref?: (row: T) => string;
  rowTitle?: (row: T) => string;
  columns: TableColumn<T>[];
};

export function Table<T>({ label, filterKey, rows, rowKey, rowHref, rowTitle, columns }: TableProps<T>) {
  const searchParams = useSearchParams();
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [resizing, setResizing] = useState<string>();
  const header = useRef<HTMLTableRowElement>(null);
  const drag = useRef<{ pointerId: number; x: number; resize: (delta: number) => void }>(null);
  const prevFilterKey = useRef(filterKey);

  // Share only the space above the column minimums. Keep a little room to
  // move each divider even when the table needs to scroll on a small screen.
  const minimums = columns.map(column => column.minWidth ?? minimumColumnWidth);
  const baseWidth = minimums.reduce((sum, width) => sum + width, 0);
  const extraWidth = columns.length * 24;
  const shares = columns.map(({ key }) => weights[key] ?? 1);
  // The user can hide every column except those resized to their minimum.
  if (!shares.some(Boolean)) shares.fill(1);
  const total = shares.reduce((sum, share) => sum + share, 0);
  const flexibleWidth = `max(${extraWidth}px, 100cqi - ${baseWidth}px)`;

  const sortParam = searchParams.get("sort");
  const sortKey = sortParam && columns.some(column => column.key === sortParam)
    ? (sortParam as keyof T & string)
    : undefined;
  const sortDesc = searchParams.get("dir") === "desc";
  const rawSize = Number(searchParams.get("size"));
  const pageSize = pageSizes.includes(rawSize) ? rawSize : 10;

  const ordered = useMemo(() => (
    sortKey ? [...rows].sort((a, b) =>
      String(a[sortKey]).localeCompare(String(b[sortKey]), undefined, { numeric: true }) *
        (sortDesc ? -1 : 1)
    ) : rows
  ), [rows, sortKey, sortDesc]);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? Math.min(rawPage, pageCount) : 1;
  const start = (page - 1) * pageSize;
  const visibleRows = ordered.slice(start, start + pageSize);

  useEffect(() => {
    if (prevFilterKey.current === filterKey) return;
    prevFilterKey.current = filterKey;
    if (new URLSearchParams(window.location.search).has("page")) {
      updateSearchParams({ page: "" });
    }
  }, [filterKey]);

  function goToPage(nextPage: number) {
    updateSearchParams({ page: nextPage > 1 ? String(nextPage) : "" });
  }

  function cycleSort(key: keyof T & string) {
    if (sortKey !== key) updateSearchParams({ sort: key, dir: "", page: "" });
    else if (!sortDesc) updateSearchParams({ sort: key, dir: "desc", page: "" });
    else updateSearchParams({ sort: "", dir: "", page: "" });
  }

  function startResize(index: number) {
    // Measure once per drag. Pointer deltas are relative to the starting layout.
    const available = header.current!.getBoundingClientRect().width - baseWidth;
    const pair = shares[index] + shares[index + 1];
    const initial = { ...weights };
    columns.forEach(({ key }, i) => { initial[key] = shares[i]; });
    return (delta: number) => {
      const next = Math.min(pair, Math.max(0, shares[index] + delta * total / available));
      setWeights({
        ...initial,
        [columns[index].key]: next,
        [columns[index + 1].key]: pair - next,
      });
    };
  }

  return (
    <div className="@container rounded-xs border">
      <ScrollArea orientation="horizontal">
        <table aria-label={label} className="w-full table-fixed text-left text-sm whitespace-nowrap"
          style={{ minWidth: baseWidth + extraWidth }}>
          <colgroup>
            {columns.map(({ key }, index) => (
              <col key={key} style={{
                width: `calc(${minimums[index]}px + ${flexibleWidth} * ${shares[index] / total})`,
              }} />
            ))}
          </colgroup>
          <thead className="border-b bg-muted/75 text-breadcrumb-foreground">
            <tr ref={header} className="divide-x">
              {columns.map(({ key, label, icon }, index) => {
                const sorted = sortKey === key;
                const Icon = !sorted ? ArrowsVertical : sortDesc ? ArrowDown : ArrowUp;
                const pair = shares[index] + (shares[index + 1] ?? 0);
                return (
                  <th key={key} data-column={key} scope="col" className="relative p-0 text-[13px] font-medium"
                    aria-sort={sorted ? sortDesc ? "descending" : "ascending" : undefined}>
                    <button type="button" title={label} onClick={() => cycleSort(key)}
                      className="group flex h-8 w-full cursor-pointer items-center gap-1.5 px-3 hover:text-foreground focus-visible:-outline-offset-2 [&>svg]:shrink-0">
                      {icon}<span className="truncate">{label}</span>
                      <Icon aria-hidden className={sorted ? "size-3.5" : "size-3.5 opacity-0 group-hover:opacity-70 group-focus-visible:opacity-70"} />
                    </button>
                    {index < columns.length - 1 && <div
                      role="separator" aria-orientation="vertical" aria-label={`Resize ${label} column`}
                      aria-valuenow={pair ? Math.round(100 * shares[index] / pair) : 50}
                      title={`Resize ${label} column. Double-click to reset column widths.`} tabIndex={0}
                      onDoubleClick={() => setWeights({})}
                      className={cn(
                        "absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize touch-none select-none outline-none after:absolute after:inset-y-0 after:right-0 after:w-px hover:after:bg-breadcrumb-foreground focus-visible:after:w-0.5 focus-visible:after:bg-foreground",
                        resizing === key && "after:bg-foreground",
                      )}
                      onPointerDown={event => {
                        if (event.button !== 0 || drag.current || !header.current) return;
                        event.preventDefault();
                        event.currentTarget.setPointerCapture(event.pointerId);
                        drag.current = { pointerId: event.pointerId, x: event.clientX, resize: startResize(index) };
                        setResizing(key);
                      }}
                      onPointerMove={event => {
                        const start = drag.current;
                        if (!start || start.pointerId !== event.pointerId) return;
                        start.resize(event.clientX - start.x);
                      }}
                      onLostPointerCapture={event => {
                        if (drag.current?.pointerId !== event.pointerId) return;
                        drag.current = null;
                        setResizing(undefined);
                      }}
                      onKeyDown={event => {
                        if (event.key === "Enter") return setWeights({});
                        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                        event.preventDefault();
                        startResize(index)(event.key === "ArrowRight" ? resizeStep : -resizeStep);
                      }}
                    />}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/75">
            {visibleRows.map((row) => (
              <tr key={rowKey(row)} title={rowTitle?.(row)} className="relative divide-x divide-border/75 hover:bg-muted/50">
                {columns.map((column, index) => {
                  const content = <div className="truncate">{column.cell(row)}</div>;
                  return (
                    <td key={column.key} className="h-9 px-3">
                      {rowHref && index === 0 ? (
                        <Link href={rowHref(row)} aria-label={`Open ${String(rowKey(row))}`}
                          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">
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
      </ScrollArea>
      <nav aria-label={`${label} pagination`} className="flex min-h-9 flex-wrap items-center justify-between gap-x-1 border-t bg-muted/40 px-1 text-sm text-breadcrumb-foreground tabular-nums">
        <div className="flex items-center gap-1">
          {pageCount > 1 && <div className="flex items-center">
            <Button size="icon" className={pagerButtonClass} aria-label="Previous page" disabled={page === 1} onClick={() => goToPage(page - 1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <span className="hidden px-1 @min-[380px]:inline">{page} / {pageCount}</span>
            <Button size="icon" className={pagerButtonClass} aria-label="Next page" disabled={page === pageCount} onClick={() => goToPage(page + 1)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>}
          <span role="status" className={pageCount > 1 ? "ml-1" : "pl-2"}>
            {pageCount > 1 ? `${start + 1}–${start + visibleRows.length} of ${rows.length}` : `${rows.length} ${rows.length === 1 ? "row" : "rows"}`}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <span className="max-[440px]:sr-only">Rows per page</span>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Rows per page, ${pageSize}`}
              render={
                <Button className="h-7 gap-1 px-2 font-normal text-foreground tabular-nums hover:bg-muted-active aria-expanded:bg-muted-active" />
              }
            >
              {pageSize}
              <ChevronDown aria-hidden className="size-3.5 text-breadcrumb-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="w-24">
              <DropdownMenuRadioGroup
                aria-label="Rows per page"
                value={String(pageSize)}
                onValueChange={value => {
                  const next = Number(value);
                  updateSearchParams({ size: next === 10 ? "" : String(next), page: "" });
                }}
              >
                {pageSizes.map(size => (
                  <DropdownMenuRadioItem
                    key={size}
                    value={String(size)}
                    closeOnClick
                    className="tabular-nums"
                  >
                    {size}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>
    </div>
  );
}
