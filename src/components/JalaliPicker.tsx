import { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Sheet } from "./ui";
import {
  MONTHS,
  WEEKDAYS_SHORT,
  WEEK_ORDER,
  formatKey,
  jKey,
  jToDate,
  monthLen,
  parseKey,
  todayKey,
  toFa,
} from "../lib/jalali";
import { cn } from "../utils/cn";

export function JalaliPicker({
  open,
  value,
  onClose,
  onPick,
  offDays = [5],
  title = "انتخاب تاریخ",
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onPick: (key: string) => void;
  offDays?: number[];
  title?: string;
}) {
  const init = parseKey(value || todayKey());
  const [jy, setJy] = useState(init.jy);
  const [jm, setJm] = useState(init.jm);
  const [monthsView, setMonthsView] = useState(false);

  useEffect(() => {
    if (open) {
      const p = parseKey(value || todayKey());
      setJy(p.jy);
      setJm(p.jm);
      setMonthsView(false);
    }
  }, [open, value]);

  const prev = () => (jm === 1 ? (setJm(12), setJy(jy - 1)) : setJm(jm - 1));
  const next = () => (jm === 12 ? (setJm(1), setJy(jy + 1)) : setJm(jm + 1));

  const len = monthLen(jy, jm);
  const firstDow = jToDate({ jy, jm, jd: 1 }).getDay();
  const offset = WEEK_ORDER.indexOf(firstDow);
  const today = todayKey();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: len }, (_, i) => i + 1)];

  return (
    <Sheet open={open} onClose={onClose} title={title} z={80}>
      <div className="pb-4">
        <div className="mb-3 flex items-center justify-between">
          {monthsView ? (
            <>
              <button onClick={() => setJy(jy + 1)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800" aria-label="سال بعد">
                <ChevronRight size={20} />
              </button>
              <span className="font-extrabold">{toFa(jy)}</span>
              <button onClick={() => setJy(jy - 1)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800" aria-label="سال قبل">
                <ChevronLeft size={20} />
              </button>
            </>
          ) : (
            <>
              <button onClick={prev} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800" aria-label="ماه قبل">
                <ChevronRight size={20} />
              </button>
              <button
                onClick={() => setMonthsView(true)}
                className="rounded-xl px-4 py-2 font-extrabold text-brand-700 hover:bg-brand-50 dark:text-brand-200 dark:hover:bg-brand-500/15"
              >
                {MONTHS[jm - 1]} {toFa(jy)}
              </button>
              <button onClick={next} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 dark:bg-slate-800" aria-label="ماه بعد">
                <ChevronLeft size={20} />
              </button>
            </>
          )}
        </div>

        {monthsView ? (
          <div className="grid grid-cols-3 gap-2">
            {MONTHS.map((m, i) => (
              <button
                key={m}
                onClick={() => {
                  setJm(i + 1);
                  setMonthsView(false);
                }}
                className={cn(
                  "rounded-2xl py-3 text-sm font-bold",
                  i + 1 === jm
                    ? "bg-brand-500 text-white"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold text-slate-400">
              {WEEK_ORDER.map((d) => (
                <div key={d} className={cn("py-2", offDays.includes(d) && "text-rose-400")}>
                  {WEEKDAYS_SHORT[d]}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1 text-center">
              {cells.map((d, i) => {
                if (!d) return <div key={i} />;
                const key = jKey({ jy, jm, jd: d });
                const sel = key === value;
                const isToday = key === today;
                const off = offDays.includes(jToDate({ jy, jm, jd: d }).getDay());
                return (
                  <button
                    key={i}
                    onClick={() => {
                      onPick(key);
                      onClose();
                    }}
                    className={cn(
                      "mx-auto grid h-11 w-11 place-items-center rounded-2xl text-sm font-bold transition active:scale-90",
                      sel
                        ? "bg-gradient-to-br from-brand-500 to-indigo-500 text-white shadow-md shadow-brand-500/40"
                        : isToday
                        ? "bg-brand-50 text-brand-700 ring-2 ring-brand-400 dark:bg-brand-500/15 dark:text-brand-200"
                        : off
                        ? "text-rose-500"
                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    )}
                  >
                    {toFa(d)}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <button
          onClick={() => {
            onPick(today);
            onClose();
          }}
          className="btn-soft mt-4 w-full"
        >
          <CalendarDays size={18} /> برو به امروز
        </button>
      </div>
    </Sheet>
  );
}

export function DateField({
  value,
  onChange,
  label,
  placeholder = "انتخاب تاریخ",
  offDays,
  className,
  clearable,
}: {
  value: string | undefined;
  onChange: (key: string | undefined) => void;
  label?: string;
  placeholder?: string;
  offDays?: number[];
  className?: string;
  clearable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      {label && <span className="label">{label}</span>}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="field flex items-center justify-between gap-2 text-right"
        >
          <span className={cn("truncate", !value && "text-slate-400")}>{value ? formatKey(value) : placeholder}</span>
          <CalendarDays size={18} className="shrink-0 text-brand-500" />
        </button>
        {clearable && value && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="absolute left-10 top-1/2 -translate-y-1/2 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200"
          >
            حذف
          </button>
        )}
      </div>
      <JalaliPicker open={open} value={value ?? ""} onClose={() => setOpen(false)} onPick={onChange} offDays={offDays} />
    </div>
  );
}
