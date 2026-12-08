import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardList, Flame, Search } from "lucide-react";
import { useStore } from "../store";
import { useEditor } from "../components/EntryEditor";
import { DayCard } from "../components/DayCard";
import { DateField } from "../components/JalaliPicker";
import { ExportButtons } from "../components/ExportButtons";
import { Chip, EmptyState, Segmented } from "../components/ui";
import { buildDays, monthRange, newDay, type DaySummary, type Filter } from "../lib/calc";
import {
  MONTHS,
  addDays,
  dateOfKey,
  dateToJ,
  formatDate,
  formatDuration,
  formatHM,
  keyOfDate,
  startOfJWeek,
  todayKey,
  toFa,
} from "../lib/jalali";

type Period = "week" | "month" | "all" | "custom";

export default function Logs() {
  const { entries, cfg } = useStore();
  const { openNew } = useEditor();
  const [period, setPeriod] = useState<Period>("week");
  const [offset, setOffset] = useState(0);
  const [customFrom, setCustomFrom] = useState<string | undefined>();
  const [customTo, setCustomTo] = useState<string | undefined>();
  const [type, setType] = useState<Filter["type"]>("all");
  const [mode, setMode] = useState<Filter["mode"]>("all");
  const [q, setQ] = useState("");

  const now = Date.now();
  const nowD = new Date(now);

  const range = useMemo(() => {
    if (period === "week") {
      const s = addDays(startOfJWeek(nowD), offset * 7);
      return { from: keyOfDate(s), to: keyOfDate(addDays(s, 6)) };
    }
    if (period === "month") {
      const j = dateToJ(nowD);
      let m = j.jm + offset;
      let y = j.jy;
      while (m < 1) (m += 12), y--;
      while (m > 12) (m -= 12), y++;
      return { ...monthRange(y, m), jy: y, jm: m };
    }
    if (period === "custom") return { from: customFrom, to: customTo };
    return { from: undefined, to: undefined };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, offset, customFrom, customTo, todayKey()]);

  const hasExtraFilter = type !== "all" || mode !== "all" || q.trim() !== "";

  const days = useMemo(() => {
    const list = buildDays(entries, cfg, now, { from: range.from, to: range.to, type, mode, q });
    let out: DaySummary[] = list;
    if (period === "week" && !hasExtraFilter && range.from && range.to) {
      const map = new Map(list.map((d) => [d.key, d]));
      out = [];
      const today = todayKey();
      for (let i = 0; i < 7; i++) {
        const d = addDays(dateOfKey(range.from), i);
        const k = keyOfDate(d);
        if (k > today) break;
        out.push(map.get(k) ?? newDay(d, cfg));
      }
    }
    return [...out].sort((a, b) => (a.key < b.key ? 1 : -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, cfg, range.from, range.to, type, mode, q, period, Math.floor(now / 60000)]);

  const total = days.reduce((a, d) => a + d.minutes, 0);
  const overtime = days.reduce((a, d) => a + d.overtime, 0);
  const entryCount = days.reduce((a, d) => a + d.entries.length, 0);

  const title =
    period === "week"
      ? offset === 0
        ? "این هفته"
        : offset === -1
        ? "هفته گذشته"
        : `${toFa(Math.abs(offset))} هفته ${offset < 0 ? "قبل" : "بعد"}`
      : period === "month" && "jm" in range
      ? `${MONTHS[(range as { jm: number }).jm - 1]} ${toFa((range as { jy: number }).jy)}`
      : period === "all"
      ? "همه ثبت‌ها"
      : "بازه دلخواه";

  const rangeText =
    range.from && range.to ? `${formatDate(dateOfKey(range.from))} تا ${formatDate(dateOfKey(range.to))}` : "";

  return (
    <div className="page-in space-y-4">
      <div className="pt-2">
        <h1 className="text-2xl font-extrabold">ورود و خروج‌ها</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">روی هر ثبت بزن تا ویرایش یا حذف شود</p>
      </div>

      <Segmented<Period>
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setOffset(0);
        }}
        options={[
          { value: "week", label: "هفته" },
          { value: "month", label: "ماه" },
          { value: "all", label: "همه" },
          { value: "custom", label: "بازه" },
        ]}
      />

      {(period === "week" || period === "month") && (
        <div className="card flex items-center justify-between p-2">
          <button onClick={() => setOffset(offset - 1)} className="grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 active:scale-90 dark:bg-slate-800" aria-label="قبلی">
            <ChevronRight size={20} />
          </button>
          <button onClick={() => setOffset(0)} className="text-center">
            <p className="font-extrabold">{title}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{rangeText}</p>
          </button>
          <button
            onClick={() => setOffset(Math.min(0, offset + 1))}
            disabled={offset >= 0}
            className="grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 active:scale-90 disabled:opacity-30 dark:bg-slate-800"
            aria-label="بعدی"
          >
            <ChevronLeft size={20} />
          </button>
        </div>
      )}

      {period === "custom" && (
        <div className="card grid grid-cols-2 gap-3 p-4">
          <DateField label="از تاریخ" value={customFrom} onChange={setCustomFrom} offDays={cfg.offDays} clearable />
          <DateField label="تا تاریخ" value={customTo} onChange={setCustomTo} offDays={cfg.offDays} clearable />
        </div>
      )}

      {/* فیلترهای سریع */}
      <div className="space-y-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو در توضیحات…" className="field !pr-11" />
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={type === "all"} onClick={() => setType("all")}>همه ثبت‌ها</Chip>
          <Chip active={type === "in"} onClick={() => setType(type === "in" ? "all" : "in")}>فقط ورودها</Chip>
          <Chip active={type === "out"} onClick={() => setType(type === "out" ? "all" : "out")}>فقط خروج‌ها</Chip>
          <Chip active={mode === "physical"} onClick={() => setMode(mode === "physical" ? "all" : "physical")}>حضوری</Chip>
          <Chip active={mode === "remote"} onClick={() => setMode(mode === "remote" ? "all" : "remote")}>ریموت</Chip>
        </div>
      </div>

      {/* خلاصه */}
      <div className="grid grid-cols-3 gap-2">
        <div className="card p-3 text-center">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">مجموع کار</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums">{formatHM(total)}</p>
        </div>
        <div className="card p-3 text-center">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">تعداد ثبت</p>
          <p className="mt-1 text-lg font-extrabold">{toFa(entryCount)}</p>
        </div>
        <div className="card p-3 text-center">
          <p className="flex items-center justify-center gap-1 text-[11px] text-fuchsia-600 dark:text-fuchsia-300">
            <Flame size={11} /> اضافه‌کاری
          </p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-fuchsia-600 dark:text-fuchsia-300" title={formatDuration(overtime)}>
            {formatHM(overtime)}
          </p>
        </div>
      </div>

      {days.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={28} />}
          title="ثبتی در این بازه پیدا نشد"
          hint="بازه یا فیلترها را تغییر بده، یا با دکمه + یک ثبت دستی اضافه کن."
        />
      ) : (
        <div className="space-y-3">
          {days.map((d, i) => (
            <DayCard
              key={d.key}
              day={d}
              defaultOpen={period === "week" && offset === 0 && i < 2 && d.entries.length > 0}
              onAdd={() => openNew({ dateKey: d.key, time: "09:00" })}
            />
          ))}
        </div>
      )}

      <div className="pt-2">
        <ExportButtons
          filter={{ from: range.from, to: range.to, mode, type: "all" }}
          title={`گزارش ${title}`}
          prefix="worklog"
        />
      </div>
    </div>
  );
}
