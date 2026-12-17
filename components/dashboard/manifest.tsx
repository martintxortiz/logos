"use client";

import {
  Building, Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight,
  Close, Cube, Table as TableIcon, Timer,
} from "@carbon/icons-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button, pagerButtonClass } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { surfaceClass } from "@/components/ui/menu-styles";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, type TableColumn } from "@/components/ui/table";
import { sectionHref } from "@/lib/dashboard-sections";
import { exportTableCsv } from "@/lib/download-csv";
import { day, gameTime, infrastructure, now, operations } from "@/lib/flight-plan";
import { readParamList, updateSearchParams } from "@/lib/url-params";
import { cn } from "@/lib/utils";
import { operationColumns, type OperationRow } from "./program-tables";
import {
  checkboxFilter, formatRowTitle, TableActions, TableToolbar,
  useHiddenColumns, useUrlQuery,
} from "./table-controls";
import { useVehicles } from "./use-vehicles";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
const MAX_VISIBLE_PER_DAY = 3;

const dottedLinkClass =
  "truncate underline decoration-dotted decoration-muted-foreground/70 underline-offset-2 transition-colors hover:text-link hover:decoration-link";
const floatingPanelClass = cn(surfaceClass, "fixed z-50 max-w-[calc(100vw-1rem)] shadow-md");

type MonthCursor = { year: number; month: number };
type LaunchRecord = OperationRow & {
  launch: number;
  countdown: string;
  iso: string;
  dayKey: string;
  monthKey: string;
  year: number;
  month: number;
  clock: string;
};
type PanelAnchor = { left: number; top?: number; bottom?: number };
type DayPanel = { dayKey: string; label: string; items: LaunchRecord[]; anchor: PanelAnchor };
type HoverPanel =
  | { type: "launch"; item: LaunchRecord; anchor: PanelAnchor }
  | ({ type: "day" } & DayPanel);
type PreviewHandlers = (open: (element: HTMLElement) => void) => {
  onPointerEnter: (event: React.PointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
  onFocus: (event: React.FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
};

const shortMonth = (month: number) => MONTHS[month].slice(0, 3);
const facilityRefByName = new Map(infrastructure.map(row => [row.name, row.reference]));
const operationHref = (reference: string) => sectionHref("operations", reference);
const padHref = (pad: string) => {
  const name = `${pad} Launch Pad`;
  return sectionHref("infrastructure", facilityRefByName.get(name) ?? name);
};
const monthKeyOf = (year: number, month: number) => `${year}-${String(month + 1).padStart(2, "0")}`;

function parseMonthParam(value: string | null): MonthCursor | null {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [year, month] = value.split("-").map(Number);
  return Number.isInteger(year) && month >= 1 && month <= 12 ? { year, month: month - 1 } : null;
}

function parseYearParam(value: string | null): number | null {
  if (!value || !/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return Number.isInteger(year) ? year : null;
}

function addMonths(cursor: MonthCursor, delta: number): MonthCursor {
  const date = new Date(Date.UTC(cursor.year, cursor.month + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

function formatCountdown(launch: number) {
  const totalMinutes = Math.floor(Math.abs(launch - now) / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  return `T${launch >= now ? "−" : "+"}${days}d ${String(hours).padStart(2, "0")}h`;
}

function computeAnchor(rect: DOMRect, panelWidth: number, minSpaceBelow: number): PanelAnchor {
  const left = Math.max(8, Math.min(window.innerWidth - panelWidth - 8, rect.left));
  return window.innerHeight - rect.bottom >= minSpaceBelow
    ? { left, top: rect.bottom + 4 }
    : { left, bottom: Math.max(8, window.innerHeight - rect.top + 4) };
}

function monthBounds(year: number, month: number) {
  const firstOfMonth = Date.UTC(year, month, 1);
  // Mon = 0 .. Sun = 6
  return {
    firstOfMonth,
    firstWeekday: (new Date(firstOfMonth).getUTCDay() + 6) % 7,
    daysInMonth: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
  };
}

const nowDayStart = Math.floor(now / day) * day;
const nowDate = new Date(nowDayStart);
const nowMonth: MonthCursor = { year: nowDate.getUTCFullYear(), month: nowDate.getUTCMonth() };

const launches: LaunchRecord[] = operations
  .map(row => {
    const date = new Date(row.launch);
    const iso = date.toISOString();
    return {
      ...row,
      date: gameTime(row.launch),
      countdown: formatCountdown(row.launch),
      iso,
      dayKey: iso.slice(0, 10),
      monthKey: iso.slice(0, 7),
      year: date.getUTCFullYear(),
      month: date.getUTCMonth(),
      clock: iso.slice(11, 16),
    };
  })
  .sort((a, b) => a.launch - b.launch || a.reference.localeCompare(b.reference));

const vehicleOptions = [...new Set(launches.map(row => row.vehicle))];
const padOptions = [...new Set(launches.map(row => row.pad))];

const manifestTableColumns: TableColumn<LaunchRecord>[] = [
  ...operationColumns,
  {
    key: "countdown",
    label: "Countdown",
    minWidth: 104,
    icon: <Timer aria-hidden />,
    cell: row => <span className="font-mono text-[13px] tabular-nums text-breadcrumb-foreground">{row.countdown}</span>,
  },
];

function initialMonth(reference: string | null): MonthCursor {
  const match = reference ? launches.find(row => row.reference === reference) : undefined;
  return match ? { year: match.year, month: match.month } : nowMonth;
}

function buildCalendarCells(cursor: MonthCursor) {
  const { firstOfMonth, firstWeekday, daysInMonth } = monthBounds(cursor.year, cursor.month);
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
  return { cells, weeks: totalCells / 7 };
}

function buildMiniMonth(year: number, month: number) {
  const { firstOfMonth, firstWeekday, daysInMonth } = monthBounds(year, month);
  return [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const start = firstOfMonth + index * day;
      return {
        dayKey: new Date(start).toISOString().slice(0, 10),
        dayOfMonth: index + 1,
        isToday: start === nowDayStart,
      };
    }),
  ];
}

function LaunchDot({ selected }: { selected: boolean }) {
  return <span aria-hidden className={cn("size-1.5 shrink-0 rotate-45", selected ? "bg-link" : "bg-breadcrumb-foreground")} />;
}

function VehicleLink({ name, href, onSelect }: { name: string; href?: string; onSelect?: () => void }) {
  if (!href) return <span className="truncate" title={name}>{name}</span>;
  return <Link href={href} title={name} onClick={onSelect} className={dottedLinkClass}>{name}</Link>;
}

function LaunchDetailCard({ item, vehicleHref }: { item: LaunchRecord; vehicleHref?: string }) {
  return (
    <div className="flex flex-col gap-1.5 p-2.5 text-xs">
      <div className="min-w-0">
        <Link href={operationHref(item.reference)} title={item.name}
          className={cn("inline-block max-w-full text-sm font-medium text-foreground", dottedLinkClass)}>
          {item.name}
        </Link>
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-breadcrumb-foreground">
        <span className="text-muted-foreground">Vehicle</span>
        <span className="w-fit max-w-full truncate text-foreground/90">
          <VehicleLink name={item.vehicle} href={vehicleHref} />
        </span>
        <span className="text-muted-foreground">Launch pad</span>
        <Link href={padHref(item.pad)} title={`${item.pad} Launch Pad`} className={cn("w-fit max-w-full text-foreground/90", dottedLinkClass)}>
          {item.pad}
        </Link>
        <span className="text-muted-foreground">Launch UT</span>
        <time dateTime={item.iso} className="font-mono text-foreground/90 tabular-nums">{item.date}</time>
        <span className="text-muted-foreground">Countdown</span>
        <span className="font-mono text-foreground/90 tabular-nums">{item.countdown}</span>
        <span className="text-muted-foreground">ID</span>
        <code title={item.reference} className="truncate font-mono text-foreground/90">{item.reference}</code>
      </div>
    </div>
  );
}

function DayLaunchList({ label, items, vehicleHref, selectedRef, onSelect }: {
  label: string;
  items: LaunchRecord[];
  vehicleHref: (name: string) => string | undefined;
  selectedRef?: string | null;
  onSelect?: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between border-b px-2.5 py-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground/90">{label}</span>
        <span className="font-mono tabular-nums">{items.length} {items.length === 1 ? "launch" : "launches"}</span>
      </div>
      <ScrollArea viewportClassName="max-h-64">
        <ul className="divide-y divide-border/75 p-1">
          {items.map(item => (
            <li key={item.reference} className="flex items-center gap-2 px-2 py-1.5">
              <LaunchDot selected={selectedRef === item.reference} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <Link href={operationHref(item.reference)} title={item.name} onClick={onSelect}
                    className={cn("font-medium text-foreground", dottedLinkClass)}>
                    {item.name}
                  </Link>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{item.clock} UT</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex min-w-0 items-center gap-1">
                    <VehicleLink name={item.vehicle} href={vehicleHref(item.vehicle)} onSelect={onSelect} />
                    <span aria-hidden className="shrink-0">·</span>
                    <Link href={padHref(item.pad)} title={`${item.pad} Launch Pad`} onClick={onSelect} className={dottedLinkClass}>
                      {item.pad}
                    </Link>
                  </div>
                  <span className="shrink-0 font-mono tabular-nums">{item.countdown}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </>
  );
}

function PeriodDropdown({
  anchor, triggerLabel, triggerAriaLabel, triggerTitle, groupLabel, value, nowHint, atNow, options, onJumpNow, onSelect,
}: {
  anchor: RefObject<HTMLDivElement | null>;
  triggerLabel: ReactNode;
  triggerAriaLabel: string;
  triggerTitle: string;
  groupLabel: string;
  value: string;
  nowHint: string;
  atNow: boolean;
  options: { value: string; label: string; count: number }[];
  onJumpNow: () => void;
  onSelect: (value: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="muted" className="w-28 gap-1 rounded-none border-x-0 pr-2 tabular-nums focus-visible:relative focus-visible:z-10 sm:w-40" />
        }
        aria-label={triggerAriaLabel}
        title={triggerTitle}
      >
        {triggerLabel}
        <ChevronDown aria-hidden className="size-3.5 text-breadcrumb-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent anchor={anchor} align="start" className="w-(--anchor-width)">
        <DropdownMenuItem disabled={atNow} onClick={onJumpNow}>
          <span>Now</span>
          <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">{nowHint}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup aria-label={groupLabel}>
          {options.map(option => (
            <DropdownMenuItem
              key={option.value}
              aria-current={option.value === value ? "true" : undefined}
              onClick={() => onSelect(option.value)}
              className="justify-between gap-2 aria-[current=true]:bg-topbar-menu-highlight/60 aria-[current=true]:text-foreground"
            >
              <span>{option.label}</span>
              {option.count > 0 && <span className="font-mono text-xs text-muted-foreground tabular-nums">{option.count}</span>}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function YearCalendar({
  year, yearMonths, byDay, countByMonth, openDayKey, previewHandlers, showDayPreview, toggleDayPanel, onSelectMonth,
}: {
  year: number;
  yearMonths: { month: number; monthKey: string; cells: ReturnType<typeof buildMiniMonth> }[];
  byDay: Map<string, LaunchRecord[]>;
  countByMonth: Map<string, number>;
  openDayKey?: string;
  previewHandlers: PreviewHandlers;
  showDayPreview: (dayKey: string, label: string, items: LaunchRecord[], element: HTMLElement) => void;
  toggleDayPanel: (dayKey: string, label: string, items: LaunchRecord[], element: HTMLElement) => void;
  onSelectMonth: (month: number) => void;
}) {
  return (
    <ScrollArea
      role="region"
      aria-label={`Launch calendar for ${year}`}
      className="min-h-0 flex-1"
      contentClassName="grid grid-cols-2 gap-px bg-border/60 max-lg:min-h-full sm:grid-cols-3 lg:h-full lg:min-h-[27rem] lg:grid-cols-4 lg:grid-rows-3"
    >
      {yearMonths.map(({ month, monthKey, cells }) => {
        const monthCount = countByMonth.get(monthKey) ?? 0;
        return (
          <div key={monthKey} className="flex min-h-0 flex-col bg-background px-2.5 py-1.5">
            <div className="mb-1 flex shrink-0 items-center justify-between gap-2">
              <button type="button" onClick={() => onSelectMonth(month)}
                className="cursor-pointer text-xs font-medium text-foreground/90 underline-offset-2 hover:text-foreground hover:underline">
                {MONTHS[month]}
              </button>
              {monthCount > 0 && <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{monthCount}</span>}
            </div>
            <div className="mb-0.5 grid shrink-0 grid-cols-7 text-center text-[10px] leading-tight text-muted-foreground/70 select-none">
              {WEEKDAYS.map(dayName => <span key={dayName}>{dayName[0]}</span>)}
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-7 gap-px text-[11px] tabular-nums lg:grid-rows-6">
              {cells.map((cell, index) => {
                if (!cell) return <span key={`empty-${month}-${index}`} aria-hidden />;
                const dayLaunches = byDay.get(cell.dayKey) ?? [];
                const count = dayLaunches.length;
                const dayLabel = `${shortMonth(month)} ${cell.dayOfMonth}`;
                const baseCell = "group relative flex h-7 w-full items-center justify-center rounded-xs leading-none transition-colors lg:h-full lg:min-h-4";

                if (count === 0) {
                  return (
                    <span key={cell.dayKey} className={cn(baseCell, !cell.isToday && "text-muted-foreground/75")}>
                      {cell.isToday ? (
                        <span className="flex size-4.5 items-center justify-center rounded-xs bg-muted-active text-[11px] font-medium leading-none normal-nums text-foreground">
                          {cell.dayOfMonth}
                        </span>
                      ) : cell.dayOfMonth}
                    </span>
                  );
                }

                const diamond = (
                  <>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute size-3.5 rotate-45 rounded-[1px] bg-black transition-colors group-hover:bg-neutral-800 dark:bg-white dark:group-hover:bg-neutral-200"
                    />
                    <span className="relative z-10 text-[9px] font-medium leading-none normal-nums">
                      {cell.dayOfMonth}
                    </span>
                  </>
                );
                const launchCellClass = cn(baseCell, "text-white dark:text-black");
                const hover = previewHandlers(el => showDayPreview(cell.dayKey, dayLabel, dayLaunches, el));

                return count === 1 ? (
                  <Link key={cell.dayKey} href={operationHref(dayLaunches[0].reference)}
                    aria-label={`${dayLabel}, ${dayLaunches[0].name}`} {...hover} className={launchCellClass}>
                    {diamond}
                  </Link>
                ) : (
                  <button key={cell.dayKey} type="button" data-manifest-trigger
                    aria-label={`${dayLabel}, ${count} launches`} aria-expanded={openDayKey === cell.dayKey}
                    {...hover} onClick={e => toggleDayPanel(cell.dayKey, dayLabel, dayLaunches, e.currentTarget)}
                    className={cn(launchCellClass, "cursor-pointer")}>
                    {diamond}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </ScrollArea>
  );
}

function MonthCalendar({
  cursor, calendar, byDay, selectedRef, previewedRef, openDayKey, previewHandlers, showLaunchPreview, toggleDayPanel,
}: {
  cursor: MonthCursor;
  calendar: ReturnType<typeof buildCalendarCells>;
  byDay: Map<string, LaunchRecord[]>;
  selectedRef?: string;
  previewedRef?: string;
  openDayKey?: string;
  previewHandlers: PreviewHandlers;
  showLaunchPreview: (item: LaunchRecord, element: HTMLElement) => void;
  toggleDayPanel: (dayKey: string, label: string, items: LaunchRecord[], element: HTMLElement) => void;
}) {
  return (
    <>
      <div className="grid h-8 shrink-0 grid-cols-7 divide-x border-b bg-muted/75 text-[13px] font-medium text-breadcrumb-foreground select-none">
        {WEEKDAYS.map(dayName => (
          <div key={dayName} className="flex items-center px-2.5">
            <span className="hidden sm:inline">{dayName}</span>
            <span className="sm:hidden">{dayName[0]}</span>
          </div>
        ))}
      </div>
      <div
        role="region"
        aria-label={`Launch calendar for ${MONTHS[cursor.month]} ${cursor.year}`}
        style={{ gridTemplateRows: `repeat(${calendar.weeks}, minmax(0, 1fr))` }}
        className="grid min-h-0 flex-1 grid-cols-7 gap-px bg-border/60"
      >
        {calendar.cells.map(cell => {
          const dayLaunches = byDay.get(cell.dayKey) ?? [];
          const visible = dayLaunches.length > MAX_VISIBLE_PER_DAY ? dayLaunches.slice(0, MAX_VISIBLE_PER_DAY - 1) : dayLaunches;
          const hiddenCount = dayLaunches.length - visible.length;
          const dayLabel = `${shortMonth(cell.month)} ${cell.dayOfMonth}`;

          return (
            <div key={cell.dayKey} className={cn("flex min-h-0 flex-col overflow-hidden p-1.5", cell.inMonth ? "bg-background" : "bg-muted/30")}>
              <div className="mb-1 flex shrink-0 items-center text-xs tabular-nums select-none">
                <span className={cn(
                  "leading-none",
                  cell.isToday
                    ? "rounded-xs bg-muted-active px-1.5 py-0.5 font-medium text-foreground"
                    : cell.inMonth ? "text-breadcrumb-foreground" : "text-muted-foreground/45",
                )}>
                  {!cell.inMonth && cell.dayOfMonth === 1 ? `${shortMonth(cell.month)} 1` : cell.dayOfMonth}
                </span>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
                {visible.map(item => {
                  const isSelected = selectedRef === item.reference;
                  const isPreviewed = previewedRef === item.reference;
                  return (
                    <Link
                      key={item.reference}
                      href={operationHref(item.reference)}
                      {...previewHandlers(el => showLaunchPreview(item, el))}
                      className={cn(
                        "group flex w-full cursor-pointer flex-col rounded-xs px-1 py-0.5 text-left hover:bg-muted/80",
                        (isSelected || isPreviewed) && "bg-muted/80",
                      )}
                    >
                      <div className="flex w-full min-w-0 items-center gap-1.5">
                        <LaunchDot selected={isSelected} />
                        <span className={cn(
                          "truncate text-xs leading-tight font-medium",
                          isSelected || isPreviewed ? "text-foreground" : "text-foreground/90 group-hover:text-foreground",
                        )}>
                          {item.name}
                        </span>
                        <span className="ml-auto hidden shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums xl:inline">
                          {item.clock}
                        </span>
                      </div>
                    </Link>
                  );
                })}
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    data-manifest-trigger
                    aria-expanded={openDayKey === cell.dayKey}
                    onPointerDown={e => { if (e.button === 0) toggleDayPanel(cell.dayKey, dayLabel, dayLaunches, e.currentTarget); }}
                    onClick={e => { if (e.detail === 0) toggleDayPanel(cell.dayKey, dayLabel, dayLaunches, e.currentTarget); }}
                    className={cn(
                      "w-full cursor-pointer rounded-xs px-1 py-0.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                      openDayKey === cell.dayKey && "bg-muted/80 text-foreground",
                    )}
                  >
                    +{hiddenCount} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function Manifest() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("operation");
  const { rows: vehicleRows } = useVehicles();

  const [query, setQuery] = useUrlQuery("manifestQuery");
  const vehicles = useMemo(() => readParamList(searchParams, "vehicle"), [searchParams]);
  const pads = useMemo(() => readParamList(searchParams, "pad"), [searchParams]);
  const [hiddenColumns, setHiddenColumns, visibleTableColumns] = useHiddenColumns(manifestTableColumns, "manifestHidden");

  const view: "calendar" | "table" = searchParams.get("view") === "table" ? "table" : "calendar";
  const isYear = searchParams.get("scale") === "year";
  const parsedMonth = parseMonthParam(searchParams.get("month"));
  const parsedYear = parseYearParam(searchParams.get("year"));
  const cursor = useMemo<MonthCursor>(
    () => parsedMonth ?? (parsedYear !== null ? { year: parsedYear, month: nowMonth.month } : initialMonth(reference)),
    [parsedMonth?.year, parsedMonth?.month, parsedYear, reference],
  );

  const [selectedRef, setSelectedRef] = useState<string | null>(reference);
  const [dayPanel, setDayPanel] = useState<DayPanel | null>(null);
  const [hoverPanel, setHoverPanel] = useState<HoverPanel | null>(null);
  const [lastRef, setLastRef] = useState<string | null>(reference);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepperRef = useRef<HTMLDivElement>(null);

  if (reference !== lastRef) {
    setLastRef(reference);
    if (reference) {
      setSelectedRef(reference);
      setDayPanel(null);
      setHoverPanel(null);
    }
  }

  const cancelClose = useCallback(() => {
    if (!closeTimerRef.current) return;
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }, []);

  const closePanels = useCallback(() => {
    cancelClose();
    setDayPanel(null);
    setHoverPanel(null);
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setHoverPanel(null);
      closeTimerRef.current = null;
    }, 150);
  }, [cancelClose]);

  const previewHandlers: PreviewHandlers = open => ({
    onPointerEnter: e => { if (e.pointerType !== "touch") open(e.currentTarget); },
    onPointerLeave: scheduleClose,
    onFocus: e => open(e.currentTarget),
    onBlur: scheduleClose,
  });

  useEffect(() => () => cancelClose(), [cancelClose]);

  // Close floating panels on outside click, Escape, or viewport resize.
  const hasPanel = Boolean(dayPanel || hoverPanel);
  const hasDayPanel = Boolean(dayPanel);
  useEffect(() => {
    if (!hasPanel) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!hasDayPanel) return;
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-manifest-panel]") && !target?.closest("[data-manifest-trigger]")) setDayPanel(null);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") closePanels(); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", closePanels);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", closePanels);
    };
  }, [hasPanel, hasDayPanel, closePanels]);

  const vehicleUuidByName = useMemo(
    () => new Map(vehicleRows.map(row => [row.name.toLowerCase(), row.uuid])),
    [vehicleRows],
  );
  const vehicleHref = (name: string) => {
    const uuid = vehicleUuidByName.get(name.toLowerCase());
    return uuid ? sectionHref("catalog", uuid) : undefined;
  };

  const search = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      launches.filter(
        row =>
          (!vehicles.length || vehicles.includes(row.vehicle)) &&
          (!pads.length || pads.includes(row.pad)) &&
          (!search || [row.reference, row.name, row.vehicle, row.pad, row.date].some(v => v.toLowerCase().includes(search))),
      ),
    [vehicles, pads, search],
  );

  const { byDay, countByMonth, countByYear } = useMemo(() => {
    const byDay = new Map<string, LaunchRecord[]>();
    const countByMonth = new Map<string, number>();
    const countByYear = new Map<number, number>();
    for (const row of filtered) {
      const list = byDay.get(row.dayKey);
      if (list) list.push(row);
      else byDay.set(row.dayKey, [row]);
      countByMonth.set(row.monthKey, (countByMonth.get(row.monthKey) ?? 0) + 1);
      countByYear.set(row.year, (countByYear.get(row.year) ?? 0) + 1);
    }
    return { byDay, countByMonth, countByYear };
  }, [filtered]);

  const currentMonthKey = monthKeyOf(cursor.year, cursor.month);
  const scopedCount = isYear ? (countByYear.get(cursor.year) ?? 0) : (countByMonth.get(currentMonthKey) ?? 0);
  const selectedIndex = selectedRef ? filtered.findIndex(row => row.reference === selectedRef) : -1;
  const activeSelected = selectedIndex >= 0 ? filtered[selectedIndex] : null;

  const calendar = useMemo(
    () => (view === "calendar" && !isYear ? buildCalendarCells(cursor) : null),
    [view, isYear, cursor],
  );
  const yearMonths = useMemo(
    () =>
      view === "calendar" && isYear
        ? Array.from({ length: 12 }, (_, month) => ({
            month,
            monthKey: monthKeyOf(cursor.year, month),
            cells: buildMiniMonth(cursor.year, month),
          }))
        : null,
    [view, isYear, cursor.year],
  );

  const periodOptions = useMemo(() => {
    if (isYear) {
      return [...new Set([nowMonth.year, cursor.year, ...countByYear.keys()])]
        .sort((a, b) => a - b)
        .map(year => ({ value: String(year), label: String(year), count: countByYear.get(year) ?? 0 }));
    }
    return [...new Set([monthKeyOf(nowMonth.year, nowMonth.month), currentMonthKey, ...countByMonth.keys()])]
      .sort((a, b) => a.localeCompare(b))
      .map(key => {
        const [year, month] = key.split("-").map(Number);
        return { value: key, label: `${MONTHS[month - 1]} ${year}`, count: countByMonth.get(key) ?? 0 };
      });
  }, [isYear, cursor.year, currentMonthKey, countByMonth, countByYear]);

  const nextOutside = useMemo(() => {
    if (scopedCount > 0 || !filtered.length) return undefined;
    const cutoff = isYear ? cursor.year : Date.UTC(cursor.year, cursor.month, 1);
    return filtered.find(row => (isYear ? row.year : row.launch) >= cutoff) ?? filtered[filtered.length - 1];
  }, [scopedCount, filtered, isYear, cursor]);

  function setMonth(next: MonthCursor, nextYearScale = isYear) {
    closePanels();
    const atNowYear = next.year === nowMonth.year;
    updateSearchParams(
      nextYearScale
        ? { scale: "year", month: "", year: atNowYear ? "" : String(next.year) }
        : { scale: "", year: "", month: atNowYear && next.month === nowMonth.month ? "" : monthKeyOf(next.year, next.month) },
    );
  }

  function showLaunchPreview(item: LaunchRecord, element: HTMLElement) {
    cancelClose();
    setHoverPanel({ type: "launch", item, anchor: computeAnchor(element.getBoundingClientRect(), 256, 176) });
  }

  function showDayPreview(dayKey: string, label: string, items: LaunchRecord[], element: HTMLElement) {
    cancelClose();
    setHoverPanel({
      type: "day", dayKey, label, items,
      anchor: computeAnchor(element.getBoundingClientRect(), 288, Math.min(260, 56 + items.length * 52)),
    });
  }

  function toggleDayPanel(dayKey: string, label: string, items: LaunchRecord[], element: HTMLElement) {
    cancelClose();
    setHoverPanel(null);
    setDayPanel(prev =>
      prev?.dayKey === dayKey
        ? null
        : { dayKey, label, items, anchor: computeAnchor(element.getBoundingClientRect(), 288, 220) },
    );
  }

  function stepSelected(delta: -1 | 1) {
    if (!filtered.length) return;
    const target = filtered[selectedIndex < 0 ? 0 : (selectedIndex + delta + filtered.length) % filtered.length];
    setSelectedRef(target.reference);
    setMonth({ year: target.year, month: target.month });
  }

  const unit = isYear ? "year" : "month";
  const stepPeriod = (delta: -1 | 1) =>
    setMonth(isYear ? { year: cursor.year + delta, month: cursor.month } : addMonths(cursor, delta));

  const viewToggle = (
    <Button
      variant="muted"
      size="icon"
      aria-label={view === "calendar" ? "Switch to table view" : "Switch to calendar view"}
      title={view === "calendar" ? "Table view" : "Calendar view"}
      onClick={() => {
        closePanels();
        updateSearchParams({ view: view === "calendar" ? "table" : "" });
      }}
    >
      {view === "calendar" ? <TableIcon aria-hidden /> : <CalendarIcon aria-hidden />}
    </Button>
  );

  const toolbarTrailing = view === "calendar" ? (
    <>
      <div ref={stepperRef} className="flex items-center">
        <Button variant="muted" size="icon" className="rounded-r-none border-r-0 focus-visible:relative focus-visible:z-10"
          aria-label={`Previous ${unit}`} title={`Previous ${unit}`} onClick={() => stepPeriod(-1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <PeriodDropdown
          anchor={stepperRef}
          triggerLabel={isYear ? (
            <span>{cursor.year}</span>
          ) : (
            <>
              <span className="hidden sm:inline">{MONTHS[cursor.month]} {cursor.year}</span>
              <span className="sm:hidden">{shortMonth(cursor.month)} {cursor.year}</span>
            </>
          )}
          triggerAriaLabel={isYear ? `Year, ${cursor.year}` : `Month, ${MONTHS[cursor.month]} ${cursor.year}`}
          triggerTitle={`Jump to ${unit}`}
          groupLabel={isYear ? "Year" : "Month"}
          value={isYear ? String(cursor.year) : currentMonthKey}
          nowHint={isYear ? String(nowMonth.year) : `${shortMonth(nowMonth.month)} ${nowMonth.year}`}
          atNow={isYear ? cursor.year === nowMonth.year : cursor.year === nowMonth.year && cursor.month === nowMonth.month}
          options={periodOptions}
          onJumpNow={() => setMonth(nowMonth)}
          onSelect={value => {
            const next = isYear ? { year: Number(value), month: cursor.month } : parseMonthParam(value);
            if (next) setMonth(next);
          }}
        />
        <Button variant="muted" size="icon" className="rounded-l-none border-l-0 focus-visible:relative focus-visible:z-10"
          aria-label={`Next ${unit}`} title={`Next ${unit}`} onClick={() => stepPeriod(1)}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <Button variant="muted" aria-label={isYear ? "Switch to month view" : "Switch to year view"}
        title={isYear ? "Month view" : "Year view"} onClick={() => setMonth(cursor, !isYear)}>
        {isYear ? "Month" : "Year"}
      </Button>
      {viewToggle}
    </>
  ) : (
    <>
      <TableActions
        columns={manifestTableColumns}
        hidden={hiddenColumns}
        setHidden={setHiddenColumns}
        disabled={!filtered.length}
        onExport={() => exportTableCsv("manifest.csv", manifestTableColumns, filtered)}
      />
      {viewToggle}
    </>
  );

  return (
    <section className={cn(view === "calendar" && "flex min-h-0 flex-1 flex-col")}>
      <TableToolbar
        searchLabel="Search manifest"
        query={query}
        setQuery={setQuery}
        filters={[
          checkboxFilter("Vehicle", Cube, vehicleOptions, vehicles, next => updateSearchParams({ vehicle: next })),
          checkboxFilter("Launch pad", Building, padOptions, pads, next => updateSearchParams({ pad: next })),
        ]}
        trailing={toolbarTrailing}
      />

      {view === "table" ? (
        <Table
          label="Manifest"
          rows={filtered}
          columns={visibleTableColumns}
          emptyMessage={!search && !vehicles.length && !pads.length ? "No launches yet" : undefined}
          rowKey={row => row.reference}
          filterKey={JSON.stringify([search, vehicles, pads])}
          rowHref={row => operationHref(row.reference)}
          rowTitle={row => formatRowTitle(row, visibleTableColumns)}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xs border text-sm">
          {yearMonths ? (
            <YearCalendar
              year={cursor.year}
              yearMonths={yearMonths}
              byDay={byDay}
              countByMonth={countByMonth}
              openDayKey={dayPanel?.dayKey}
              previewHandlers={previewHandlers}
              showDayPreview={showDayPreview}
              toggleDayPanel={toggleDayPanel}
              onSelectMonth={month => setMonth({ year: cursor.year, month }, false)}
            />
          ) : calendar && (
            <MonthCalendar
              cursor={cursor}
              calendar={calendar}
              byDay={byDay}
              selectedRef={activeSelected?.reference}
              previewedRef={!dayPanel && hoverPanel?.type === "launch" ? hoverPanel.item.reference : undefined}
              openDayKey={dayPanel?.dayKey}
              previewHandlers={previewHandlers}
              showLaunchPreview={showLaunchPreview}
              toggleDayPanel={toggleDayPanel}
            />
          )}

          {hoverPanel && !dayPanel && (
            <div
              onPointerEnter={cancelClose}
              onPointerLeave={scheduleClose}
              onFocusCapture={cancelClose}
              onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) scheduleClose(); }}
              style={hoverPanel.anchor}
              className={cn(floatingPanelClass, hoverPanel.type === "launch" ? "w-64" : "w-72")}
            >
              {hoverPanel.type === "launch" ? (
                <LaunchDetailCard item={hoverPanel.item} vehicleHref={vehicleHref(hoverPanel.item.vehicle)} />
              ) : (
                <DayLaunchList label={hoverPanel.label} items={hoverPanel.items} vehicleHref={vehicleHref}
                  selectedRef={activeSelected?.reference} onSelect={closePanels} />
              )}
            </div>
          )}

          {dayPanel && (
            <div data-manifest-panel role="dialog" style={dayPanel.anchor} className={cn(floatingPanelClass, "w-72")}>
              <DayLaunchList label={dayPanel.label} items={dayPanel.items} vehicleHref={vehicleHref}
                selectedRef={activeSelected?.reference} onSelect={() => setDayPanel(null)} />
            </div>
          )}

          <div className="flex h-8 shrink-0 items-center justify-between gap-3 overflow-hidden border-t bg-muted/40 px-3 text-xs whitespace-nowrap text-breadcrumb-foreground tabular-nums">
            {activeSelected ? (
              <>
                <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
                  <code className="shrink-0 font-mono text-xs text-muted-foreground">{activeSelected.reference}</code>
                  <span className="truncate font-medium text-foreground/90">{activeSelected.name}</span>
                  <span className="hidden truncate sm:inline">{activeSelected.vehicle} · {activeSelected.pad}</span>
                  <time dateTime={activeSelected.iso} className="hidden shrink-0 font-mono text-xs md:inline">
                    {activeSelected.date} UT
                  </time>
                  <span className="shrink-0 font-mono text-xs text-breadcrumb-foreground">{activeSelected.countdown}</span>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <span className="mr-1 hidden font-mono text-xs text-muted-foreground sm:inline">
                    {selectedIndex + 1} / {filtered.length}
                  </span>
                  <Button size="icon" className={pagerButtonClass} aria-label="Previous launch" title="Previous launch"
                    disabled={filtered.length < 2} onClick={() => stepSelected(-1)}>
                    <ChevronLeft aria-hidden className="size-3.5" />
                  </Button>
                  <Button size="icon" className={pagerButtonClass} aria-label="Next launch" title="Next launch"
                    disabled={filtered.length < 2} onClick={() => stepSelected(1)}>
                    <ChevronRight aria-hidden className="size-3.5" />
                  </Button>
                  <Button size="icon" className="size-6 text-breadcrumb-foreground hover:bg-muted-active"
                    aria-label="Clear selection" title="Clear selection"
                    onClick={() => {
                      setSelectedRef(null);
                      setDayPanel(null);
                      if (reference) updateSearchParams({ operation: "" });
                    }}>
                    <Close aria-hidden className="size-3.5" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span role="status">
                  {scopedCount} {scopedCount === 1 ? "launch" : "launches"}
                  {filtered.length !== scopedCount && ` of ${filtered.length}`}
                </span>
                {nextOutside && (
                  <Button variant="muted" className="h-6 px-2 text-xs"
                    onClick={() => setMonth({ year: nextOutside.year, month: isYear ? cursor.month : nextOutside.month })}>
                    Jump to {isYear ? nextOutside.year : `${shortMonth(nextOutside.month)} ${nextOutside.year}`}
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
