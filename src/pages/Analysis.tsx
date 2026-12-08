import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarOff,
  CalendarRange,
  ChevronDown,
  Flame,
  Gauge,
  SlidersHorizontal,
  Sparkles,
  Timer,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useStore } from "../store";
import { useEditor } from "../components/EntryEditor";
import { DayCard } from "../components/DayCard";
import { DateField } from "../components/JalaliPicker";
import { ExportButtons } from "../components/ExportButtons";
import { Chip, EmptyState, SectionTitle, Segmented } from "../components/ui";
import { buildDays, computeStats, monthRange, weeklyCapacityMin, type Filter } from "../lib/calc";
import {
  MONTHS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  WEEK_ORDER,
  addDays,
  dateOfKey,
  dateToJ,
  formatDate,
  formatDuration,
  formatHM,
  formatHoursDecimal,
  keyOfDate,
  startOfJWeek,
  toFa,
} from "../lib/jalali";
import { cn } from "../utils/cn";

type Preset = "all" | "week" | "month" | "lastMonth" | "d30" | "year" | "custom";

export default function Analysis() {
  const { entries, cfg } = useStore();
  const { openNew } = useEditor();
  const [preset, setPreset] = useState<Preset>("all");
  const [from, setFrom] = useState<string | undefined>();
  const [to, setTo] = useState<string | undefined>();
  const [single, setSingle] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [mode, setMode] = useState<Filter["mode"]>("all");
  const [status, setStatus] = useState<Filter["status"]>("all");
  const [openFilters, setOpenFilters] = useState(true);
  const [showAllUnder, setShowAllUnder] = useState(false);

  const now = Date.now();
  const nowD = new Date(now);

  const applyPreset = (p: Preset) => {
    setPreset(p);
    setSingle(false);
    const j = dateToJ(nowD);
    if (p === "all") (setFrom(undefined), setTo(undefined));
    if (p === "week") {
      const s = startOfJWeek(nowD);
      setFrom(keyOfDate(s));
      setTo(keyOfDate(addDays(s, 6)));
    }
    if (p === "month") {
      const r = monthRange(j.jy, j.jm);
      setFrom(r.from);
      setTo(r.to);
    }
    if (p === "lastMonth") {
      const y = j.jm === 1 ? j.jy - 1 : j.jy;
      const m = j.jm === 1 ? 12 : j.jm - 1;
      const r = monthRange(y, m);
      setFrom(r.from);
      setTo(r.to);
    }
    if (p === "d30") {
      setFrom(keyOfDate(addDays(nowD, -29)));
      setTo(keyOfDate(nowD));
    }
    if (p === "year") {
      setFrom(`${j.jy}-01-01`);
      setTo(`${j.jy}-12-29`);
    }
  };

  const filter: Partial<Filter> = { from, to, weekdays, mode, status };
  const days = useMemo(
    () => buildDays(entries, cfg, now, filter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, cfg, from, to, weekdays, mode, status, Math.floor(now / 60000)]
  );
  const stats = useMemo(
    () => computeStats(days, cfg, filter, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days, cfg]
  );

  const target = cfg.dailyHours * 60;
  const activeFilters = (weekdays.length ? 1 : 0) + (mode !== "all" ? 1 : 0) + (status !== "all" ? 1 : 0) + (from || to ? 1 : 0);
  const diffAvg = stats.avgMin - target;
  const balance = stats.totalMin - stats.expectedMin;

  const chartDays = days.slice(-14);
  const chartMax = Math.max(target * 1.2, ...chartDays.map((d) => d.minutes), 60);

  const underShown = showAllUnder ? stats.underDays : stats.underDays.slice(0, 8);

  return (
    <div className="page-in space-y-4">
      <div className="pt-2">
        <h1 className="text-2xl font-extrabold">تحلیل ساعت کاری</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          هدف روزانه: {formatDuration(target)} · ظرفیت هفته: {formatDuration(weeklyCapacityMin(cfg))}
        </p>
      </div>

      {/* فیلتر */}
      <div className="card overflow-hidden">
        <button
          onClick={() => setOpenFilters((o) => !o)}
          className="flex w-full items-center justify-between p-4"
        >
          <span className="flex items-center gap-2 font-extrabold">
            <SlidersHorizontal size={18} className="text-brand-500" /> فیلترها
            {activeFilters > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[11px] text-white">
                {toFa(activeFilters)}
              </span>
            )}
          </span>
          <ChevronDown size={18} className={cn("text-slate-400 transition", openFilters && "rotate-180")} />
        </button>
        {openFilters && (
          <div className="space-y-4 border-t border-slate-100 p-4 dark:border-slate-800">
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {(
                [
                  ["all", "همه زمان‌ها"],
                  ["week", "این هفته"],
                  ["month", "این ماه"],
                  ["lastMonth", "ماه قبل"],
                  ["d30", "۳۰ روز اخیر"],
                  ["year", "امسال"],
                ] as [Preset, string][]
              ).map(([p, label]) => (
                <Chip key={p} active={preset === p} onClick={() => applyPreset(p)}>
                  {label}
                </Chip>
              ))}
            </div>

            <Segmented<"range" | "single">
              size="sm"
              value={single ? "single" : "range"}
              onChange={(v) => {
                setPreset("custom");
                setSingle(v === "single");
                if (v === "single") setTo(from);
              }}
              options={[
                { value: "range", label: "بازه تاریخ", icon: <CalendarRange size={14} /> },
                { value: "single", label: "تاریخ مشخص", icon: <CalendarOff size={14} /> },
              ]}
            />
            {single ? (
              <DateField
                label="تاریخ"
                value={from}
                onChange={(k) => {
                  setPreset("custom");
                  setFrom(k);
                  setTo(k);
                }}
                offDays={cfg.offDays}
                clearable
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <DateField
                  label="از تاریخ"
                  value={from}
                  onChange={(k) => {
                    setPreset("custom");
                    setFrom(k);
                  }}
                  offDays={cfg.offDays}
                  clearable
                />
                <DateField
                  label="تا تاریخ"
                  value={to}
                  onChange={(k) => {
                    setPreset("custom");
                    setTo(k);
                  }}
                  offDays={cfg.offDays}
                  clearable
                />
              </div>
            )}

            <div>
              <span className="label">روزهای هفته</span>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEK_ORDER.map((d) => {
                  const on = weekdays.includes(d);
                  return (
                    <button
                      key={d}
                      title={WEEKDAYS[d]}
                      onClick={() => setWeekdays(on ? weekdays.filter((x) => x !== d) : [...weekdays, d])}
                      className={cn(
                        "rounded-xl py-2.5 text-sm font-extrabold transition active:scale-90",
                        on
                          ? "bg-brand-500 text-white shadow-md shadow-brand-500/30"
                          : cfg.offDays.includes(d)
                          ? "bg-rose-50 text-rose-500 dark:bg-rose-500/10"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      )}
                    >
                      {WEEKDAYS_SHORT[d]}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {weekdays.length ? weekdays.map((d) => WEEKDAYS[d]).join("، ") : "همه روزها (برای فیلتر، روزها را انتخاب کن)"}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <span className="label">نوع کار</span>
                <Segmented<Filter["mode"]>
                  size="sm"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "all", label: "همه" },
                    { value: "physical", label: "حضوری" },
                    { value: "remote", label: "ریموت" },
                  ]}
                />
              </div>
              <div>
                <span className="label">وضعیت ورود و خروج</span>
                <Segmented<Filter["status"]>
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: "همه" },
                    { value: "complete", label: "کامل (ورود و خروج)" },
                    { value: "incomplete", label: "ناقص" },
                  ]}
                />
              </div>
            </div>
            {activeFilters > 0 && (
              <button
                onClick={() => {
                  applyPreset("all");
                  setWeekdays([]);
                  setMode("all");
                  setStatus("all");
                }}
                className="btn-soft w-full"
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>
        )}
      </div>

      {days.length === 0 ? (
        <EmptyState
          icon={<BarChart3 size={28} />}
          title="داده‌ای برای تحلیل وجود ندارد"
          hint="ورود و خروج ثبت کن یا فایل اکسل قبلی‌ات را از تنظیمات وارد کن. اگر فیلتر زده‌ای، آن را باز کن."
        />
      ) : (
        <>
          {/* کارت اصلی */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-indigo-600 to-violet-700 p-5 text-white shadow-xl shadow-brand-700/30">
            <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
            <div className="absolute -bottom-12 right-10 h-32 w-32 rounded-full bg-white/5" />
            <p className="relative text-xs font-bold text-white/80">میانگین کار در روز</p>
            <p className="relative mt-1 text-4xl font-extrabold tabular-nums">{formatHM(stats.avgMin)}</p>
            <p className="relative mt-1 text-sm text-white/85">
              {formatDuration(stats.avgMin)}
            </p>
            <div className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
              {diffAvg >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {diffAvg >= 0 ? "بالاتر از هدف" : "کمتر از هدف"} ({formatDuration(Math.abs(diffAvg))})
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={<TrendingDown size={18} />}
              tone="amber"
              label="روز کمتر از هدف"
              value={toFa(stats.underDays.length)}
              sub={`از ${toFa(stats.workedDays)} روز کاری`}
            />
            <StatCard
              icon={<Flame size={18} />}
              tone="fuchsia"
              label="مجموع اضافه‌کاری"
              value={formatHM(stats.overtimeMin)}
              sub={`${toFa(stats.overDays.length)} روز اضافه‌کار`}
            />
            <StatCard
              icon={<Timer size={18} />}
              tone="emerald"
              label="مجموع ساعت کار"
              value={formatHM(stats.totalMin)}
              sub={`${formatHoursDecimal(stats.totalMin)} ساعت`}
            />
            <StatCard
              icon={<Gauge size={18} />}
              tone="sky"
              label="میانگین هفتگی"
              value={formatHM(stats.weeklyAvgMin)}
              sub={`ظرفیت ${formatHM(weeklyCapacityMin(cfg))}`}
            />
          </div>

          <div className="card flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">تراز نسبت به هدف بازه</p>
              <p className="mt-0.5 text-[11px] text-slate-400">هدف: {formatDuration(stats.expectedMin)}</p>
            </div>
            <span
              className={cn(
                "rounded-2xl px-4 py-2 text-lg font-extrabold tabular-nums",
                balance >= 0
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              )}
              dir="ltr"
            >
              {balance >= 0 ? "+" : "-"}
              {formatHM(Math.abs(balance))}
            </span>
          </div>

          {/* نمودار */}
          <SectionTitle>روزهای اخیر</SectionTitle>
          <div className="card p-4">
            <div className="relative flex h-40 items-end gap-1.5" dir="rtl">
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-brand-400/70"
                style={{ bottom: `${(target / chartMax) * 100}%` }}
              >
                <span className="absolute -top-4 left-0 text-[10px] font-bold text-brand-500">هدف</span>
              </div>
              {chartDays.map((d) => {
                const h = Math.max(4, (d.minutes / chartMax) * 100);
                const color =
                  d.overtime > 0 ? "bg-fuchsia-500" : d.offDay ? "bg-slate-400" : d.deficit > 0 ? "bg-amber-400" : "bg-emerald-500";
                return (
                  <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className={cn("w-full max-w-6 rounded-t-lg", color)} style={{ height: `${h}%` }} title={formatHM(d.minutes)} />
                  </div>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-1.5" dir="rtl">
              {chartDays.map((d) => (
                <div key={d.key} className="flex-1 text-center text-[9px] leading-3 text-slate-400">
                  {WEEKDAYS_SHORT[d.weekday]}
                  <br />
                  {toFa(dateToJ(d.date).jd)}
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <Legend color="bg-emerald-500" label="به هدف رسیده" />
              <Legend color="bg-amber-400" label="کمتر از هدف" />
              <Legend color="bg-fuchsia-500" label="اضافه‌کاری" />
            </div>
          </div>

          {/* ماهانه */}
          <SectionTitle>تفکیک ماهانه</SectionTitle>
          <div className="space-y-3">
            {stats.months.map((m) => {
              const pct = m.expected ? Math.min(100, (m.minutes / m.expected) * 100) : 100;
              return (
                <div key={m.ym} className="card p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-extrabold">
                      {MONTHS[m.jm - 1]} {toFa(m.jy)}
                    </p>
                    <p className="text-lg font-extrabold tabular-nums">{formatHM(m.minutes)}</p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={cn("h-full rounded-full", m.minutes > m.expected ? "bg-fuchsia-500" : "bg-emerald-500")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center text-[11px]">
                    <Mini label="هدف" value={formatHM(m.expected)} />
                    <Mini label="روز کاری" value={toFa(m.workedDays)} />
                    <Mini label="اضافه‌کاری" value={formatHM(m.overtime)} cls="text-fuchsia-600 dark:text-fuchsia-300" />
                    <Mini label="کسری" value={formatHM(m.deficit)} cls="text-amber-600 dark:text-amber-300" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* روزهای کمتر از هدف */}
          <SectionTitle
            action={<span className="text-xs text-slate-400">{toFa(stats.underDays.length)} روز</span>}
          >
            روزهایی که کمتر از {formatDuration(target)} کار کردی
          </SectionTitle>
          {stats.underDays.length === 0 ? (
            <div className="card flex items-center gap-3 p-4 text-sm font-bold text-emerald-600 dark:text-emerald-300">
              <Sparkles size={20} /> عالی! هیچ روزی کمتر از هدف نبوده.
            </div>
          ) : (
            <div className="space-y-3">
              {underShown.map((d) => (
                <DayCard key={d.key} day={d} />
              ))}
              {stats.underDays.length > 8 && (
                <button onClick={() => setShowAllUnder((s) => !s)} className="btn-soft w-full">
                  {showAllUnder ? "نمایش کمتر" : `نمایش همه (${toFa(stats.underDays.length)} روز)`}
                </button>
              )}
            </div>
          )}

          {/* روزهای بدون ثبت */}
          {stats.absentKeys.length > 0 && (
            <>
              <SectionTitle>روزهای کاری بدون ثبت ({toFa(stats.absentKeys.length)})</SectionTitle>
              <div className="card p-4">
                <p className="mb-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                  روی هر روز بزن تا ورود/خروج فراموش‌شده‌اش را ثبت کنی.
                </p>
                <div className="flex flex-wrap gap-2">
                  {stats.absentKeys.slice(0, 40).map((k) => (
                    <Chip key={k} onClick={() => openNew({ dateKey: k, time: "09:00", type: "in" })}>
                      {WEEKDAYS_SHORT[dateOfKey(k).getDay()]} {formatDate(dateOfKey(k), false)}
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}

      <div className="pt-2">
        <SectionTitle>خروجی و اشتراک‌گذاری این گزارش</SectionTitle>
        <ExportButtons filter={filter} title="گزارش تحلیل ساعت کاری" prefix="worklog-report" />
      </div>
    </div>
  );
}

const TONES: Record<string, string> = {
  amber: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  fuchsia: "bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-300",
  emerald: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  sky: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
};

function StatCard({
  icon,
  tone,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="card p-4">
      <span className={cn("grid h-9 w-9 place-items-center rounded-xl", TONES[tone])}>{icon}</span>
      <p className="mt-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>
    </div>
  );
}

function Mini({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 py-2 dark:bg-slate-800/60">
      <p className="text-slate-400">{label}</p>
      <p className={cn("mt-0.5 font-extrabold tabular-nums", cls)}>{value}</p>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-2.5 w-2.5 rounded-full", color)} />
      {label}
    </span>
  );
}
