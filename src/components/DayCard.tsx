import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Flame,
  Home as HomeIcon,
  LogIn,
  LogOut,
  PencilLine,
  Plus,
  Radio,
  TrendingDown,
  Umbrella,
} from "lucide-react";
import type { DaySummary, EntryInfo } from "../lib/calc";
import type { Entry } from "../lib/types";
import { Badge } from "./ui";
import { useEditor } from "./EntryEditor";
import { WEEKDAYS, formatDate, formatDuration, formatHM, formatTime, toFa } from "../lib/jalali";
import { cn } from "../utils/cn";

export function EntryCard({ entry, info }: { entry: Entry; info?: EntryInfo }) {
  const { openEdit } = useEditor();
  const isIn = entry.type === "in";
  return (
    <button
      onClick={() => openEdit(entry)}
      className="flex w-full items-center gap-3 rounded-2xl bg-slate-50/80 p-3 text-right transition active:scale-[0.99] dark:bg-slate-800/50"
    >
      <span
        className={cn(
          "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
          isIn
            ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
            : "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
        )}
      >
        {isIn ? <LogIn size={20} /> : <LogOut size={20} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-lg font-extrabold leading-none">{formatTime(entry.ts)}</span>
          <span
            className={cn(
              "text-xs font-bold",
              isIn ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"
            )}
          >
            {isIn ? "ورود" : "خروج"}
          </span>
          <Badge
            icon={entry.mode === "physical" ? <Building2 size={11} /> : <HomeIcon size={11} />}
            className={
              entry.mode === "physical"
                ? "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"
                : "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200"
            }
          >
            {entry.mode === "physical" ? "حضوری" : "ریموت"}
          </Badge>
          {entry.manual && (
            <Badge
              icon={<PencilLine size={11} />}
              className="bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200"
            >
              دستی
            </Badge>
          )}
          {info?.flag === "open" && (
            <Badge icon={<Radio size={11} />} className="bg-emerald-500 text-white">
              در حال کار
            </Badge>
          )}
          {info?.flag === "missingOut" && (
            <Badge icon={<AlertTriangle size={11} />} className="bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200">
              بدون خروج
            </Badge>
          )}
          {info?.flag === "missingIn" && (
            <Badge icon={<AlertTriangle size={11} />} className="bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200">
              بدون ورود
            </Badge>
          )}
        </span>
        {entry.note && (
          <span className="mt-1.5 block truncate text-xs text-slate-500 dark:text-slate-400">{entry.note}</span>
        )}
      </span>
      {info?.minutes !== undefined && (
        <span className="shrink-0 text-left">
          <span className="block text-[10px] text-slate-400">مدت</span>
          <span className="text-sm font-extrabold text-slate-700 dark:text-slate-200">{formatHM(info.minutes)}</span>
        </span>
      )}
    </button>
  );
}

export function DayCard({
  day,
  defaultOpen = false,
  collapsible = true,
  onAdd,
}: {
  day: DaySummary;
  defaultOpen?: boolean;
  collapsible?: boolean;
  onAdd?: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const { openNew } = useEditor();
  const empty = day.entries.length === 0;
  const pct = day.expected ? Math.min(100, (day.minutes / day.expected) * 100) : day.minutes > 0 ? 100 : 0;
  const over = day.overtime > 0;
  const under = !day.offDay && day.expected > 0 && day.deficit > 0 && !day.hasOpen;

  const barColor = over ? "bg-fuchsia-500" : under ? "bg-amber-400" : "bg-emerald-500";
  const accent = day.offDay
    ? "border-s-slate-300 dark:border-s-slate-600"
    : over
    ? "border-s-fuchsia-500"
    : day.incomplete
    ? "border-s-amber-400"
    : under
    ? "border-s-amber-400"
    : empty
    ? "border-s-slate-200 dark:border-s-slate-700"
    : "border-s-emerald-500";

  return (
    <div className={cn("card overflow-hidden border-s-4", accent, empty && "opacity-80")}>
      <button
        className="flex w-full items-center gap-3 p-4 text-right"
        onClick={() => (empty ? onAdd?.() : collapsible && setOpen((o) => !o))}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-extrabold">{WEEKDAYS[day.weekday]}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(day.date)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {day.offDay && (
              <Badge icon={<Umbrella size={11} />} className="bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                {day.minutes > 0 ? "کار در روز تعطیل" : "تعطیل"}
              </Badge>
            )}
            {day.hasOpen && (
              <Badge icon={<Radio size={11} />} className="bg-emerald-500 text-white">
                در حال کار
              </Badge>
            )}
            {over && (
              <Badge icon={<Flame size={11} />} className="bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-200">
                اضافه‌کاری {formatDuration(day.overtime)}
              </Badge>
            )}
            {under && (
              <Badge icon={<TrendingDown size={11} />} className="bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200">
                {formatDuration(day.deficit)} کسری
              </Badge>
            )}
            {day.incomplete && (
              <Badge icon={<AlertTriangle size={11} />} className="bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200">
                ناقص
              </Badge>
            )}
            {empty && !day.offDay && (
              <Badge className="bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">بدون ثبت</Badge>
            )}
          </div>
        </div>
        <div className="shrink-0 text-left">
          {empty ? (
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-200">
              <Plus size={20} />
            </span>
          ) : (
            <>
              <div className="text-xl font-extrabold leading-none">{formatHM(day.minutes)}</div>
              <div className="mt-1 text-[10px] text-slate-400">
                {day.expected ? `از ${toFa(day.expected / 60)} ساعت` : "ساعت"}
              </div>
            </>
          )}
        </div>
        {!empty && collapsible && (
          <ChevronDown size={18} className={cn("shrink-0 text-slate-400 transition", open && "rotate-180")} />
        )}
      </button>

      {!empty && (
        <div className="px-4 pb-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {open && !empty && (
        <div className="space-y-2 p-4 pt-3">
          {day.entries.map((e) => (
            <EntryCard key={e.id} entry={e} info={day.info[e.id]} />
          ))}
          <button
            onClick={() => openNew({ dateKey: day.key })}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 py-2.5 text-xs font-bold text-slate-500 dark:border-slate-700 dark:text-slate-400"
          >
            <Plus size={14} /> افزودن ثبت برای این روز
          </button>
        </div>
      )}
    </div>
  );
}
