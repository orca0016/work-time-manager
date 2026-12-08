import { useMemo, useRef, useState } from "react";
import {
  AlarmClockCheck,
  AlertTriangle,
  Building2,
  Fingerprint,
  Flame,
  Home as HomeIcon,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useStore } from "../store";
import { useEditor } from "../components/EntryEditor";
import { EntryCard } from "../components/DayCard";
import { Segmented, SectionTitle, EmptyState } from "../components/ui";
import { MAX_OPEN_MIN, buildDays, currentWeekRange, newDay, weeklyCapacityMin } from "../lib/calc";
import { useNow } from "../lib/hooks";
import type { EntryType, WorkMode } from "../lib/types";
import {
  formatDuration,
  formatFullDate,
  formatHM,
  formatTime,
  keyOfTs,
  pad2,
  toFa,
  todayKey,
} from "../lib/jalali";
import { cn } from "../utils/cn";

const R = 118;
const C = 2 * Math.PI * R;

export default function Home() {
  const { entries, cfg, addEntry, toast } = useStore();
  const { openNew } = useEditor();
  const now = useNow(1000);
  const minuteKey = Math.floor(now / 60000);

  const [override, setOverride] = useState<"auto" | EntryType>("auto");
  const [mode, setMode] = useState<WorkMode>(cfg.defaultMode);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [progress, setProgress] = useState(0);
  const [justDone, setJustDone] = useState(false);

  const last = entries[entries.length - 1];
  const lastAge = last ? (now - last.ts) / 60000 : 0;
  const working = !!last && last.type === "in" && lastAge <= MAX_OPEN_MIN;
  const stale = !!last && last.type === "in" && lastAge > MAX_OPEN_MIN;
  const autoType: EntryType = working ? "out" : "in";
  const type: EntryType = override === "auto" ? autoType : override;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const days = useMemo(() => buildDays(entries, cfg, now), [entries, cfg, minuteKey]);
  const today = days.find((d) => d.key === todayKey()) ?? newDay(new Date(now), cfg);
  const week = currentWeekRange(new Date(now));
  const weekMin = days.filter((d) => d.key >= week.from && d.key <= week.to).reduce((a, d) => a + d.minutes, 0);
  const weekCap = weeklyCapacityMin(cfg);

  const remaining = Math.max(0, today.expected - today.minutes);
  const pct = today.expected ? Math.min(100, (today.minutes / today.expected) * 100) : today.minutes > 0 ? 100 : 0;
  const finishAt = working && remaining > 0 ? now + remaining * 60000 : null;

  // نگه‌داشتن دکمه
  const holding = useRef(false);
  const raf = useRef(0);
  const startT = useRef(0);
  const latest = useRef({ type, mode, note });
  latest.current = { type, mode, note };

  const complete = () => {
    const { type: t, mode: m, note: n } = latest.current;
    const ts = Date.now();
    addEntry({ type: t, ts, mode: m, note: n.trim(), manual: false });
    navigator.vibrate?.([40, 50, 40]);
    toast(`${t === "in" ? "ورود" : "خروج"} ساعت ${formatTime(ts)} ثبت شد ✓`, "success");
    setOverride("auto");
    setMode(cfg.defaultMode);
    setNote("");
    setShowNote(false);
    setProgress(0);
    setJustDone(true);
    setTimeout(() => setJustDone(false), 700);
  };

  const startHold = () => {
    if (holding.current) return;
    holding.current = true;
    startT.current = performance.now();
    navigator.vibrate?.(12);
    const tick = () => {
      if (!holding.current) return;
      const p = Math.min(1, (performance.now() - startT.current) / cfg.holdMs);
      setProgress(p);
      if (p >= 1) {
        holding.current = false;
        complete();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const cancelHold = () => {
    if (!holding.current) return;
    holding.current = false;
    cancelAnimationFrame(raf.current);
    setProgress(0);
  };

  const isIn = type === "in";
  const elapsedSec = working && last ? Math.max(0, Math.floor((now - last.ts) / 1000)) : 0;
  const clock = `${pad2(new Date(now).getHours())}:${pad2(new Date(now).getMinutes())}`;
  const nowD = new Date(now);

  return (
    <div className="page-in space-y-5">
      {/* هدر تاریخ و ساعت */}
      <div className="px-1 pt-2 text-center">
        <p className="text-sm font-bold text-slate-500 dark:text-slate-400">{formatFullDate(nowD)}</p>
        <p className="mt-1 text-5xl font-extrabold tracking-tight tabular-nums" dir="ltr">
          {toFa(clock)}
          <span className="text-2xl text-slate-400">:{toFa(pad2(nowD.getSeconds()))}</span>
        </p>
      </div>

      {stale && last && (
        <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 shrink-0" size={20} />
          <div className="flex-1 text-sm leading-6">
            ورود {formatFullDate(new Date(last.ts))} ساعت {formatTime(last.ts)} بدون خروج مانده است.
            <button
              onClick={() => openNew({ type: "out", dateKey: keyOfTs(last.ts) })}
              className="mt-2 block rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
            >
              ثبت خروج فراموش‌شده
            </button>
          </div>
        </div>
      )}

      {/* وضعیت */}
      <div className="flex justify-center">
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold",
            working
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          )}
        >
          <span className="relative flex h-2.5 w-2.5">
            {working && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />}
            <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", working ? "bg-emerald-500" : "bg-slate-400")} />
          </span>
          {working && last ? (
            <>
              در محل کار از {formatTime(last.ts)} ·{" "}
              <span dir="ltr" className="tabular-nums">
                {toFa(`${pad2(Math.floor(elapsedSec / 3600))}:${pad2(Math.floor((elapsedSec % 3600) / 60))}:${pad2(elapsedSec % 60)}`)}
              </span>
            </>
          ) : (
            "الان خارج از کار هستی"
          )}
        </span>
      </div>

      {/* دکمه بزرگ */}
      <div className="flex flex-col items-center">
        <div className="relative grid h-[272px] w-[272px] place-items-center">
          {working && override === "auto" && (
            <>
              <span className="pulse-ring absolute h-[216px] w-[216px] rounded-full bg-rose-400/40" />
              <span className="pulse-ring absolute h-[216px] w-[216px] rounded-full bg-rose-400/30 [animation-delay:1.2s]" />
            </>
          )}
          {!working && override === "auto" && (
            <span className="pulse-ring absolute h-[216px] w-[216px] rounded-full bg-emerald-400/30" />
          )}
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 272 272" aria-hidden>
            <circle cx="136" cy="136" r={R} fill="none" strokeWidth="9" className="stroke-slate-200 dark:stroke-slate-800" />
            <circle
              cx="136"
              cy="136"
              r={R}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
              className={isIn ? "stroke-emerald-500" : "stroke-rose-500"}
            />
          </svg>
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              startHold();
            }}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                e.preventDefault();
                startHold();
              }
            }}
            onKeyUp={cancelHold}
            aria-label={isIn ? "برای ثبت ورود نگه دارید" : "برای ثبت خروج نگه دارید"}
            style={{ transform: `scale(${1 - progress * 0.06})`, WebkitTouchCallout: "none" }}
            className={cn(
              "relative z-10 flex h-[210px] w-[210px] touch-none select-none flex-col items-center justify-center gap-1 rounded-full text-white transition-[background,box-shadow] duration-300 outline-none focus-visible:ring-4 focus-visible:ring-brand-400/50",
              isIn
                ? "bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-600 shadow-[0_20px_50px_-10px_rgba(16,185,129,0.65)]"
                : "bg-gradient-to-br from-rose-400 via-rose-500 to-pink-600 shadow-[0_20px_50px_-10px_rgba(244,63,94,0.65)]",
              justDone && "pop"
            )}
          >
            <span className="absolute inset-2 rounded-full border border-white/25" />
            {justDone ? <Sparkles size={64} strokeWidth={1.6} /> : <Fingerprint size={68} strokeWidth={1.5} />}
            <span className="text-3xl font-extrabold leading-none">{isIn ? "ورود" : "خروج"}</span>
            <span className="text-[11px] font-medium text-white/85">نگه دارید</span>
          </button>
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          {override === "auto" ? (
            <>
              <Wand2 size={13} /> تشخیص خودکار: {working ? "الان در حال کار هستی، پس خروج" : "الان خارج هستی، پس ورود"}
            </>
          ) : (
            <>انتخاب دستی: {isIn ? "ورود" : "خروج"}</>
          )}
        </p>
      </div>

      {/* کنترل‌ها */}
      <div className="card space-y-4 p-4">
        <div>
          <span className="label">وضعیت ثبت</span>
          <Segmented<"auto" | EntryType>
            value={override}
            onChange={setOverride}
            options={[
              { value: "auto", label: "خودکار", icon: <Wand2 size={15} /> },
              {
                value: "in",
                label: "ورود",
                icon: <LogIn size={15} />,
                active: "bg-emerald-500 text-white shadow-md shadow-emerald-500/30",
              },
              {
                value: "out",
                label: "خروج",
                icon: <LogOut size={15} />,
                active: "bg-rose-500 text-white shadow-md shadow-rose-500/30",
              },
            ]}
          />
        </div>
        <div>
          <span className="label">نوع کار</span>
          <Segmented<WorkMode>
            value={mode}
            onChange={setMode}
            options={[
              {
                value: "physical",
                label: "حضوری",
                icon: <Building2 size={15} />,
                active: "bg-brand-600 text-white shadow-md shadow-brand-600/30",
              },
              {
                value: "remote",
                label: "ریموت",
                icon: <HomeIcon size={15} />,
                active: "bg-sky-500 text-white shadow-md shadow-sky-500/30",
              },
            ]}
          />
        </div>
        {showNote ? (
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="توضیح برای این ثبت…"
            className="field"
          />
        ) : (
          <button
            onClick={() => setShowNote(true)}
            className="flex items-center gap-1.5 text-xs font-bold text-brand-600 dark:text-brand-300"
          >
            <MessageSquarePlus size={15} /> افزودن توضیح
          </button>
        )}
      </div>

      {/* امروز */}
      <div className="card p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">کارکرد امروز</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums">{formatHM(today.minutes)}</p>
          </div>
          <div className="text-left">
            {today.offDay ? (
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                امروز تعطیل است
              </span>
            ) : (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-400">هدف {formatDuration(today.expected)}</p>
                {today.overtime > 0 ? (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-fuchsia-100 px-3 py-1 text-xs font-bold text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-200">
                    <Flame size={12} /> اضافه‌کاری {formatDuration(today.overtime)}
                  </span>
                ) : (
                  <p className="mt-1 text-xs font-bold text-amber-600 dark:text-amber-300">
                    {formatDuration(remaining)} مانده
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-700",
              today.overtime > 0 ? "bg-gradient-to-l from-fuchsia-500 to-pink-400" : "bg-gradient-to-l from-emerald-500 to-teal-400"
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        {finishAt && (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-2 text-xs font-medium text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
            <AlarmClockCheck size={15} /> اگر الان ادامه بدهی، ساعت {formatTime(finishAt)} به هدف امروز می‌رسی
          </p>
        )}
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">این هفته</span>
          <span className="font-bold">
            {formatHM(weekMin)} <span className="font-normal text-slate-400">از {formatHM(weekCap)}</span>
          </span>
        </div>
      </div>

      <SectionTitle>ثبت‌های امروز</SectionTitle>
      {today.entries.length === 0 ? (
        <EmptyState
          icon={<Fingerprint size={28} />}
          title="هنوز امروز چیزی ثبت نشده"
          hint="دکمه بزرگ را نگه دار تا ورود ثبت شود. اگر ثبت یادت رفته، از دکمه + پایین صفحه استفاده کن."
        />
      ) : (
        <div className="space-y-2">
          {[...today.entries].reverse().map((e) => (
            <EntryCard key={e.id} entry={e} info={today.info[e.id]} />
          ))}
        </div>
      )}
    </div>
  );
}
