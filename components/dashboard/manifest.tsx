"use client";

import {
  Building, Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight,
  Close, LetterAa, Rocket, Table as TableIcon, Time, Timer,
} from "@carbon/icons-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, type TableColumn } from "@/components/ui/table";
import { downloadCsv, toCsv } from "@/lib/download-csv";
import { day, gameTime, now, operations } from "@/lib/flight-plan";
import { cn } from "@/lib/utils";
import { DashboardHeading } from "./dashboard-heading";
import { checkboxFilter, referenceColumn, TableActions, TableToolbar } from "./table-controls";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MAX_VISIBLE_PER_DAY = 3;

type MonthCursor = { year: number; month: number };

type LaunchRecord = {
  reference: string;
  name: string;
  vehicle: string;
  pad: string;
  launch: number;
  date: string;
  iso: string;
  dayKey: string;
  monthKey: string;
  year: number;
  month: number;
  clock: string;
};

type ManifestTableRow = {
  reference: string;
  name: string;
  vehicle: string;
  pad: string;
  date: string;
  countdown: string;
};

type PanelAnchor = {
  left: number;
  top?: number;
  bottom?: number;
};

type OpenPanel =
  | { type: "launch"; item: LaunchRecord; anchor: PanelAnchor }
  | { type: "day"; dayKey: string; label: string; items: LaunchRecord[]; anchor: PanelAnchor };

function utcDayStart(time: number) {
  return Math.floor(time / day) * day;
}

function monthKeyOf(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function addMonths(cursor: MonthCursor, delta: number): MonthCursor {
  const d = new Date(Date.UTC(cursor.year, cursor.month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

function countdown(launch: number) {
  const totalMinutes = Math.floor(Math.abs(launch - now) / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  return `T${launch >= now ? "−" : "+"}${days}d ${String(hours).padStart(2, "0")}h`;
}

function computeAnchor(rect: DOMRect, panelWidth: number, minSpaceBelow: number): PanelAnchor {
  const left = Math.max(8, Math.min(window.innerWidth - panelWidth - 8, rect.left));
  const spaceBelow = window.innerHeight - rect.bottom;
  if (spaceBelow >= minSpaceBelow) {
    return { left, top: rect.bottom + 6 };
  }
  return { left, bottom: Math.max(8, window.innerHeight - rect.top + 6) };
}

const nowDayStart = utcDayStart(now);
const nowDate = new Date(nowDayStart);
const nowMonth: MonthCursor = { year: nowDate.getUTCFullYear(), month: nowDate.getUTCMonth() };

const launches: LaunchRecord[] = operations
  .map(row => {
    const date = new Date(row.launch);
    const iso = date.toISOString();
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    return {
      ...row,
      date: gameTime(row.launch),
      iso,
      dayKey: iso.slice(0, 10),
      monthKey: monthKeyOf(year, month),
      year,
      month,
      clock: iso.slice(11, 16),
    };
  })
  .sort((a, b) => a.launch - b.launch);

const vehicleOptions = [...new Set(launches.map(row => row.vehicle))];
const padOptions = [...new Set(launches.map(row => row.pad))];

const manifestTableColumns: TableColumn<ManifestTableRow>[] = [
  referenceColumn,
  { key: "name", label: "Operation", minWidth: 120, icon: <LetterAa aria-hidden />, cell: row => <span className="font-medium">{row.name}</span> },
  { key: "vehicle", label: "Vehicle", icon: <Rocket aria-hidden />, cell: row => row.vehicle },
  { key: "pad", label: "Launch pad", minWidth: 116, icon: <Building aria-hidden />, cell: row => row.pad },
  { key: "date", label: "Launch UT", minWidth: 132, icon: <Time aria-hidden />, cell: row => <time className="tabular-nums text-breadcrumb-foreground">{row.date}</time> },
  { key: "countdown", label: "Countdown", minWidth: 104, icon: <Timer aria-hidden />, cell: row => <span className="font-mono text-[13px] tabular-nums text-breadcrumb-foreground">{row.countdown}</span> },
];

function initialMonth(reference: string | null): MonthCursor {
  const match = reference ? launches.find(row => row.reference === reference) : undefined;
  return match ? { year: match.year, month: match.month } : nowMonth;
}

function buildCalendarCells(cursor: MonthCursor) {
  const firstOfMonth = Date.UTC(cursor.year, cursor.month, 1);
  const firstWeekday = (new Date(firstOfMonth).getUTCDay() + 6) % 7; // Mon = 0 .. Sun = 6
  const daysInMonth = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const gridStart = firstOfMonth - firstWeekday * day;

  const cells = Array.from({ length: totalCells }, (_, index) => {
    const start = gridStart + index * day;
    const date = new Date(start);
    return {
      start,
      dayKey: date.toISOString().slice(0, 10),
      dayOfMonth: date.getUTCDate(),
      month: date.getUTCMonth(),
      inMonth: date.getUTCMonth() === cursor.month && date.getUTCFullYear() === cursor.year,
      isToday: start === nowDayStart,
    };
  });

  return {
    cells,
    weeks: totalCells / 7,
  };
}

function LaunchDetailCard({ item }: { item: LaunchRecord }) {
  return (
    <div className="flex flex-col gap-1.5 p-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          title={item.name}
          className="cursor-pointer truncate text-left text-sm font-medium text-link underline-offset-2 hover:underline"
        >
          {item.name}
        </button>
        <code className="shrink-0 font-mono text-[11px] text-muted-foreground">
          {item.reference}
        </code>
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-breadcrumb-foreground">
        <span className="text-muted-foreground">Vehicle</span>
        <span className="truncate text-foreground/90">{item.vehicle}</span>
        <span className="text-muted-foreground">Launch pad</span>
        <span className="truncate text-foreground/90">{item.pad}</span>
        <span className="text-muted-foreground">Launch UT</span>
        <time dateTime={item.iso} className="font-mono text-foreground/90 tabular-nums">
          {item.date}
        </time>
        <span className="text-muted-foreground">Countdown</span>
        <span className="font-mono text-foreground/90 tabular-nums">{countdown(item.launch)}</span>
      </div>
    </div>
  );
}

export function Manifest() {
  const reference = useSearchParams().get("operation");

  const [query, setQuery] = useState("");
  const [vehicles, setVehicles] = useState<string[]>([]);
  const [pads, setPads] = useState<string[]>([]);
  const [view, setView] = useState<"calendar" | "table">("calendar");
  const [hiddenColumns, setHiddenColumns] = useState<(keyof ManifestTableRow)[]>([]);

  const [cursor, setCursor] = useState<MonthCursor>(() => initialMonth(reference));
  const [selectedRef, setSelectedRef] = useState<string | null>(reference);
  const [openPanel, setOpenPanel] = useState<OpenPanel | null>(null);
  const [lastRef, setLastRef] = useState<string | null>(reference);

  if (reference !== lastRef) {
    setLastRef(reference);
    if (reference) {
      setSelectedRef(reference);
      setCursor(initialMonth(reference));
      setOpenPanel(null);
    }
  }

  // Close floating detail panel immediately on outside pointerdown, Escape, or viewport resize.
  useEffect(() => {
    if (!openPanel) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-manifest-panel]") || target?.closest("[data-manifest-trigger]")) return;
      setOpenPanel(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPanel(null);
    };
    const onResize = () => setOpenPanel(null);

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [openPanel]);

  const search = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      launches.filter(
        row =>
          (!vehicles.length || vehicles.includes(row.vehicle)) &&
          (!pads.length || pads.includes(row.pad)) &&
          (!search ||
            [row.reference, row.name, row.vehicle, row.pad, row.date].some(value =>
              value.toLowerCase().includes(search),
            )),
      ),
    [vehicles, pads, search],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, LaunchRecord[]>();
    for (const row of filtered) {
      const list = map.get(row.dayKey);
      if (list) list.push(row);
      else map.set(row.dayKey, [row]);
    }
    return map;
  }, [filtered]);

  const currentMonthKey = monthKeyOf(cursor.year, cursor.month);
  const inMonth = useMemo(
    () => filtered.filter(row => row.monthKey === currentMonthKey),
    [filtered, currentMonthKey],
  );

  const activeSelected = useMemo(
    () => (selectedRef ? filtered.find(row => row.reference === selectedRef) ?? null : null),
    [filtered, selectedRef],
  );
  const selectedIndex = activeSelected ? filtered.findIndex(row => row.reference === activeSelected.reference) : -1;

  const calendar = useMemo(() => buildCalendarCells(cursor), [cursor]);

  const monthOptions = useMemo(() => {
    const counts = new Map<string, { year: number; month: number; count: number }>();
    const ensure = (year: number, month: number) => {
      const key = monthKeyOf(year, month);
      if (!counts.has(key)) counts.set(key, { year, month, count: 0 });
      return counts.get(key)!;
    };
    ensure(nowMonth.year, nowMonth.month);
    ensure(cursor.year, cursor.month);
    for (const row of filtered) {
      ensure(row.year, row.month).count += 1;
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => ({ key, ...value }));
  }, [filtered, cursor]);

  const nextLaunchOutsideMonth = useMemo(() => {
    if (inMonth.length || !filtered.length) return undefined;
    const monthStart = Date.UTC(cursor.year, cursor.month, 1);
    return filtered.find(row => row.launch >= monthStart) ?? filtered[filtered.length - 1];
  }, [inMonth.length, filtered, cursor]);

  const isAtNowMonth = cursor.year === nowMonth.year && cursor.month === nowMonth.month;

  function setMonth(next: MonthCursor) {
    setOpenPanel(null);
    setCursor(next);
  }

  function toggleLaunchPanel(item: LaunchRecord, element: HTMLElement) {
    setSelectedRef(item.reference);
    setOpenPanel(prev => {
      if (prev?.type === "launch" && prev.item.reference === item.reference) {
        return null;
      }
      return {
        type: "launch",
        item,
        anchor: computeAnchor(element.getBoundingClientRect(), 256, 156),
      };
    });
  }

  function toggleDayPanel(dayKey: string, label: string, items: LaunchRecord[], element: HTMLElement) {
    setOpenPanel(prev => {
      if (prev?.type === "day" && prev.dayKey === dayKey) {
        return null;
      }
      return {
        type: "day",
        dayKey,
        label,
        items,
        anchor: computeAnchor(element.getBoundingClientRect(), 288, 220),
      };
    });
  }

  function stepSelected(delta: -1 | 1) {
    if (!filtered.length) return;
    const nextIndex = selectedIndex < 0
      ? 0
      : (selectedIndex + delta + filtered.length) % filtered.length;
    const target = filtered[nextIndex];
    setOpenPanel(null);
    setSelectedRef(target.reference);
    setCursor({ year: target.year, month: target.month });
  }

  const filters = [
    checkboxFilter("Vehicle", Rocket, vehicleOptions, vehicles, setVehicles),
    checkboxFilter("Launch pad", Building, padOptions, pads, setPads),
  ];

  const tableRows = useMemo<ManifestTableRow[]>(
    () =>
      filtered.map(row => ({
        reference: row.reference,
        name: row.name,
        vehicle: row.vehicle,
        pad: row.pad,
        date: row.date,
        countdown: countdown(row.launch),
      })),
    [filtered],
  );
  const visibleTableColumns = manifestTableColumns.filter(column => !hiddenColumns.includes(column.key));

  function exportTableRows() {
    downloadCsv(
      "manifest.csv",
      toCsv(
        manifestTableColumns.map(column => column.label),
        tableRows.map(row => manifestTableColumns.map(column => row[column.key])),
      ),
    );
  }

  const viewToggle = (
    <Button
      variant="muted"
      size="icon"
      aria-label={view === "calendar" ? "Switch to table view" : "Switch to calendar view"}
      title={view === "calendar" ? "Table view" : "Calendar view"}
      onClick={() => {
        setOpenPanel(null);
        setView(prev => (prev === "calendar" ? "table" : "calendar"));
      }}
    >
      {view === "calendar" ? <TableIcon aria-hidden /> : <CalendarIcon aria-hidden />}
    </Button>
  );

  const toolbarTrailing = view === "calendar" ? (
    <>
      {/* Month jump selector */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="muted" className="gap-1 pr-2 tabular-nums" />}
          aria-label={`Month, ${MONTHS[cursor.month]} ${cursor.year}`}
          title="Jump to month"
        >
          <span className="hidden sm:inline">{MONTHS[cursor.month]} {cursor.year}</span>
          <span className="sm:hidden">{SHORT_MONTHS[cursor.month]} {cursor.year}</span>
          <ChevronDown aria-hidden className="size-3.5 text-breadcrumb-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuRadioGroup
            aria-label="Month"
            value={currentMonthKey}
            onValueChange={value => {
              const [y, m] = String(value).split("-").map(Number);
              setMonth({ year: y, month: m - 1 });
            }}
          >
            {monthOptions.map(option => (
              <DropdownMenuRadioItem key={option.key} value={option.key} closeOnClick>
                <span className="flex w-full items-center justify-between gap-2">
                  <span>{MONTHS[option.month]} {option.year}</span>
                  {option.count > 0 && (
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">{option.count}</span>
                  )}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Joined 3-button stack: < Now > */}
      <div className="flex items-center">
        <Button
          variant="muted"
          size="icon"
          className="rounded-r-none border-r-0 focus-visible:relative focus-visible:z-10"
          aria-label="Previous month"
          title="Previous month"
          onClick={() => setMonth(addMonths(cursor, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="muted"
          className="rounded-none border-x-0 focus-visible:relative focus-visible:z-10 max-[480px]:hidden"
          disabled={isAtNowMonth}
          aria-label="Jump to current game month"
          title="Jump to Now"
          onClick={() => setMonth(nowMonth)}
        >
          Now
        </Button>
        <Button
          variant="muted"
          size="icon"
          className="rounded-l-none border-l-0 focus-visible:relative focus-visible:z-10"
          aria-label="Next month"
          title="Next month"
          onClick={() => setMonth(addMonths(cursor, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      {viewToggle}
    </>
  ) : (
    <>
      <TableActions
        columns={manifestTableColumns}
        hidden={hiddenColumns}
        setHidden={setHiddenColumns}
        disabled={!tableRows.length}
        onExport={exportTableRows}
      />
      {viewToggle}
    </>
  );

  return (
    <section className={cn(view === "calendar" && "flex h-[calc(100dvh-4.5rem)] min-h-[28rem] flex-col")}>
      <DashboardHeading>Manifest</DashboardHeading>
      <TableToolbar
        searchLabel="Search manifest"
        query={query}
        setQuery={setQuery}
        filters={filters}
        trailing={toolbarTrailing}
      />

      {view === "table" ? (
        <Table
          label="Manifest"
          rows={tableRows}
          columns={visibleTableColumns}
          rowKey={row => row.reference}
          filterKey={JSON.stringify([search, vehicles, pads])}
          rowTitle={row => visibleTableColumns.map(column => row[column.key]).filter(Boolean).join(" · ")}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xs border text-sm">
          {/* Weekday Header */}
          <div className="grid h-8 shrink-0 grid-cols-7 divide-x border-b bg-muted/75 text-[13px] font-medium text-breadcrumb-foreground select-none">
            {WEEKDAYS.map(dayName => (
              <div key={dayName} className="flex items-center px-2.5">
                <span className="hidden sm:inline">{dayName}</span>
                <span className="sm:hidden">{dayName[0]}</span>
              </div>
            ))}
          </div>

          {/* Calendar Month Grid */}
          <div
            role="region"
            aria-label={`Launch calendar for ${MONTHS[cursor.month]} ${cursor.year}`}
            style={{ gridTemplateRows: `repeat(${calendar.weeks}, minmax(0, 1fr))` }}
            className="grid min-h-0 flex-1 grid-cols-7 gap-px bg-border/60"
          >
            {calendar.cells.map(cell => {
              const dayLaunches = byDay.get(cell.dayKey) ?? [];
              const overflow = dayLaunches.length > MAX_VISIBLE_PER_DAY;
              const visible = overflow ? dayLaunches.slice(0, MAX_VISIBLE_PER_DAY - 1) : dayLaunches;
              const hiddenCount = dayLaunches.length - visible.length;
              const singleLaunch = dayLaunches.length === 1;

              return (
                <div
                  key={cell.dayKey}
                  className={cn(
                    "flex min-h-0 flex-col overflow-hidden p-1.5",
                    cell.inMonth ? "bg-background" : "bg-muted/30",
                  )}
                >
                  {/* Day Number */}
                  <div className="mb-1 flex shrink-0 items-center text-xs tabular-nums select-none">
                    <span
                      className={cn(
                        "leading-none",
                        cell.isToday
                          ? "rounded-xs bg-muted-active px-1.5 py-0.5 font-medium text-foreground"
                          : cell.inMonth
                            ? "text-breadcrumb-foreground"
                            : "text-muted-foreground/45",
                      )}
                    >
                      {!cell.inMonth && cell.dayOfMonth === 1
                        ? `${SHORT_MONTHS[cell.month]} 1`
                        : cell.dayOfMonth}
                    </span>
                  </div>

                  {/* Scheduled Launches */}
                  <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
                    {visible.map(item => {
                      const isSelected = activeSelected?.reference === item.reference;
                      const isPanelOpen = openPanel?.type === "launch" && openPanel.item.reference === item.reference;
                      return (
                        <button
                          key={item.reference}
                          type="button"
                          data-manifest-trigger
                          aria-expanded={isPanelOpen}
                          aria-pressed={isSelected}
                          onPointerDown={event => {
                            if (event.button !== 0) return;
                            toggleLaunchPanel(item, event.currentTarget);
                          }}
                          onClick={event => {
                            if (event.detail === 0) {
                              toggleLaunchPanel(item, event.currentTarget);
                            }
                          }}
                          className={cn(
                            "group flex w-full cursor-pointer flex-col rounded-xs px-1 py-0.5 text-left hover:bg-muted/80",
                            isSelected && "bg-muted/80",
                          )}
                        >
                          <div className="flex w-full min-w-0 items-center gap-1.5">
                            <span
                              aria-hidden
                              className={cn(
                                "size-1.5 shrink-0 rotate-45",
                                isSelected ? "bg-link" : "bg-breadcrumb-foreground",
                              )}
                            />
                            <span
                              className={cn(
                                "truncate text-xs leading-tight font-medium",
                                isSelected
                                  ? "text-foreground"
                                  : "text-foreground/90 group-hover:text-foreground",
                              )}
                            >
                              {item.name}
                            </span>
                            <span className="ml-auto hidden shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums xl:inline">
                              {item.clock}
                            </span>
                          </div>
                          {singleLaunch && (
                            <div className="hidden truncate pl-3 text-[11px] leading-tight text-muted-foreground lg:block">
                              {item.vehicle} · {item.pad}
                            </div>
                          )}
                        </button>
                      );
                    })}

                    {hiddenCount > 0 && (
                      <button
                        type="button"
                        data-manifest-trigger
                        aria-expanded={openPanel?.type === "day" && openPanel.dayKey === cell.dayKey}
                        onPointerDown={event => {
                          if (event.button !== 0) return;
                          toggleDayPanel(
                            cell.dayKey,
                            `${SHORT_MONTHS[cell.month]} ${cell.dayOfMonth}`,
                            dayLaunches,
                            event.currentTarget,
                          );
                        }}
                        onClick={event => {
                          if (event.detail === 0) {
                            toggleDayPanel(
                              cell.dayKey,
                              `${SHORT_MONTHS[cell.month]} ${cell.dayOfMonth}`,
                              dayLaunches,
                              event.currentTarget,
                            );
                          }
                        }}
                        className="w-full cursor-pointer rounded-xs px-1 py-0.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                      >
                        +{hiddenCount} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Instant Anchored Detail / Day Overflow Panel */}
          {openPanel && (
            <div
              data-manifest-panel
              role="dialog"
              style={{
                left: openPanel.anchor.left,
                top: openPanel.anchor.top,
                bottom: openPanel.anchor.bottom,
              }}
              className={cn(
                "fixed z-50 max-w-[calc(100vw-1rem)] rounded-xs bg-topbar-menu text-sm text-popover-foreground shadow-md ring-1 ring-topbar-menu-border",
                openPanel.type === "launch" ? "w-64" : "w-72",
              )}
            >
              {openPanel.type === "launch" ? (
                <LaunchDetailCard item={openPanel.item} />
              ) : (
                <>
                  <div className="flex items-center justify-between border-b px-2.5 py-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground/90">{openPanel.label}</span>
                    <span className="font-mono tabular-nums">{openPanel.items.length} launches</span>
                  </div>
                  <ul className="max-h-64 divide-y divide-border/75 overflow-y-auto p-1">
                    {openPanel.items.map(item => {
                      const rowSelected = activeSelected?.reference === item.reference;
                      return (
                        <li key={item.reference}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRef(item.reference);
                              setOpenPanel(null);
                            }}
                            className={cn(
                              "flex w-full cursor-pointer items-center gap-2 rounded-xs px-2 py-1.5 text-left hover:bg-topbar-menu-highlight",
                              rowSelected && "bg-topbar-menu-highlight",
                            )}
                          >
                            <span
                              aria-hidden
                              className={cn(
                                "size-1.5 shrink-0 rotate-45",
                                rowSelected ? "bg-link" : "bg-breadcrumb-foreground",
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-medium text-link underline-offset-2 hover:underline">
                                  {item.name}
                                </span>
                                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                                  {item.clock} UT
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                <span className="truncate">{item.vehicle} · {item.pad}</span>
                                <span className="shrink-0 font-mono tabular-nums">{countdown(item.launch)}</span>
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          )}

          {/* Fixed-Height Footer */}
          <div className="flex h-9 shrink-0 items-center justify-between gap-3 overflow-hidden border-t bg-muted/40 px-3 text-sm whitespace-nowrap text-breadcrumb-foreground tabular-nums">
            {activeSelected ? (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                  <code className="shrink-0 font-mono text-[13px] text-muted-foreground">
                    {activeSelected.reference}
                  </code>
                  <span className="truncate font-medium text-foreground/90">{activeSelected.name}</span>
                  <span className="hidden truncate sm:inline">
                    {activeSelected.vehicle} · {activeSelected.pad}
                  </span>
                  <time dateTime={activeSelected.iso} className="hidden shrink-0 font-mono text-[13px] md:inline">
                    {activeSelected.date} UT
                  </time>
                  <span className="shrink-0 font-mono text-[13px] text-breadcrumb-foreground">
                    {countdown(activeSelected.launch)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <span className="mr-1 hidden font-mono text-xs text-muted-foreground sm:inline">
                    {selectedIndex + 1} / {filtered.length}
                  </span>
                  <Button
                    size="icon"
                    className="size-7 text-breadcrumb-foreground hover:bg-muted-active"
                    aria-label="Previous launch"
                    title="Previous launch"
                    disabled={filtered.length < 2}
                    onClick={() => stepSelected(-1)}
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                  <Button
                    size="icon"
                    className="size-7 text-breadcrumb-foreground hover:bg-muted-active"
                    aria-label="Next launch"
                    title="Next launch"
                    disabled={filtered.length < 2}
                    onClick={() => stepSelected(1)}
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                  <Button
                    size="icon"
                    className="size-7 text-breadcrumb-foreground hover:bg-muted-active"
                    aria-label="Clear selection"
                    title="Clear selection"
                    onClick={() => {
                      setSelectedRef(null);
                      setOpenPanel(null);
                    }}
                  >
                    <Close aria-hidden className="size-3.5" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span role="status">
                  {inMonth.length} {inMonth.length === 1 ? "launch" : "launches"}
                  {filtered.length !== inMonth.length && ` of ${filtered.length}`}
                </span>
                {nextLaunchOutsideMonth && (
                  <Button
                    variant="muted"
                    className="h-6 px-2 text-xs"
                    onClick={() => setMonth({ year: nextLaunchOutsideMonth.year, month: nextLaunchOutsideMonth.month })}
                  >
                    Jump to {SHORT_MONTHS[nextLaunchOutsideMonth.month]} {nextLaunchOutsideMonth.year}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
