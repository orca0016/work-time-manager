import { useRef, useState } from "react";
import {
  Building2,
  CalendarPlus,
  Database,
  FileDown,
  FileUp,
  Home as HomeIcon,
  Minus,
  Monitor,
  Moon,
  Plus,
  Save,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useStore } from "../store";
import { DateField } from "../components/JalaliPicker";
import { ExportButtons } from "../components/ExportButtons";
import { Chip, SectionTitle, Segmented, Switch } from "../components/ui";
import { monthWorkdays, weeklyCapacityMin } from "../lib/calc";
import { parseWorkbook } from "../lib/excel";
import { saveFile, shareFile, isNative } from "../lib/files";
import { ensureNotifPermission } from "../lib/notify";
import { DEFAULT_CONFIG, type Config, type Entry, type ThemePref, type WorkMode } from "../lib/types";
import {
  MONTHS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  WEEK_ORDER,
  dateOfKey,
  dateToJ,
  formatDuration,
  formatFullDate,
  formatHM,
  jalaliSlash,
  toFa,
} from "../lib/jalali";
import { cn } from "../utils/cn";

interface ImportReport {
  name: string;
  added: number;
  duplicates: number;
  invalid: number;
}

export default function Settings() {
  const { cfg, setCfg, entries, mergeEntries, toast } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [newHoliday, setNewHoliday] = useState<string | undefined>();
  const [showMonths, setShowMonths] = useState(false);

  const weekCap = weeklyCapacityMin(cfg);
  const jy = dateToJ(new Date()).jy;

  const stepHours = (delta: number) => {
    const v = Math.min(16, Math.max(0.5, Math.round((cfg.dailyHours + delta) * 2) / 2));
    setCfg({ dailyHours: v });
  };

  const toggleOff = (d: number) => {
    const on = cfg.offDays.includes(d);
    if (!on && cfg.offDays.length >= 6) return toast("حداقل یک روز کاری باید باقی بماند", "warn");
    setCfg({ offDays: on ? cfg.offDays.filter((x) => x !== d) : [...cfg.offDays, d] });
  };

  const onImport = async (file: File) => {
    try {
      const name = file.name;
      let list: Entry[] = [];
      let invalid = 0;
      if (name.toLowerCase().endsWith(".json")) {
        const data = JSON.parse(await file.text());
        const arr: Partial<Entry>[] = Array.isArray(data) ? data : data.entries;
        if (!Array.isArray(arr)) throw new Error("ساختار فایل پشتیبان معتبر نیست");
        const now = Date.now();
        for (const e of arr) {
          if (!e || typeof e.ts !== "number" || (e.type !== "in" && e.type !== "out")) {
            invalid++;
            continue;
          }
          list.push({
            id: e.id || `imp-${e.ts}-${e.type}`,
            ts: e.ts - (e.ts % 60000),
            type: e.type,
            mode: e.mode === "remote" ? "remote" : "physical",
            note: e.note ?? "",
            manual: !!e.manual,
            createdAt: e.createdAt ?? now,
            updatedAt: e.updatedAt ?? now,
          });
        }
        if (data.config) setCfg({ ...DEFAULT_CONFIG, ...data.config });
      } else {
        const parsed = parseWorkbook(await file.arrayBuffer());
        list = parsed.entries;
        invalid = parsed.invalid;
      }
      const res = mergeEntries(list);
      setReport({ name, added: res.added, duplicates: res.duplicates, invalid });
      toast(
        res.added ? `${toFa(res.added)} ثبت جدید وارد شد` : "ثبت جدیدی پیدا نشد (همه قبلاً وجود داشتند)",
        res.added ? "success" : "info"
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : "خواندن فایل ناموفق بود", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const backupJson = async (share: boolean) => {
    const json = JSON.stringify({ app: "worklog", version: 1, exportedAt: Date.now(), config: cfg, entries }, null, 2);
    const name = `worklog-backup-${jalaliSlash(Date.now()).replace(/\//g, "-")}.json`;
    const r = share ? await shareFile(json, name, "application/json") : await saveFile(json, name, "application/json");
    if (r === "saved") toast(isNative() ? "پشتیبان در پوشه Documents ذخیره شد" : "فایل پشتیبان ذخیره شد");
  };

  const themeOpts: { value: ThemePref; label: string; icon: React.ReactNode }[] = [
    { value: "light", label: "روشن", icon: <Sun size={16} /> },
    { value: "dark", label: "تیره", icon: <Moon size={16} /> },
    { value: "system", label: "سیستم", icon: <Monitor size={16} /> },
  ];

  const patch = (p: Partial<Config>) => setCfg(p);

  return (
    <div className="page-in space-y-4">
      <div className="pt-2">
        <h1 className="text-2xl font-extrabold">تنظیمات</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">پیکربندی ساعت کاری، ظاهر و مدیریت داده‌ها</p>
      </div>

      <SectionTitle>ظاهر</SectionTitle>
      <div className="card p-4">
        <Segmented<ThemePref> value={cfg.theme} onChange={(theme) => patch({ theme })} options={themeOpts} />
      </div>

      <SectionTitle>پیکربندی ساعت کاری</SectionTitle>
      <div className="card space-y-5 p-4">
        <div>
          <span className="label">ساعت کار در هر روز کاری</span>
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-2 dark:bg-slate-800/60">
            <button onClick={() => stepHours(-0.5)} className="grid h-12 w-12 place-items-center rounded-xl bg-white shadow-sm active:scale-90 dark:bg-slate-700" aria-label="کم کردن">
              <Minus size={20} />
            </button>
            <div className="text-center">
              <p className="text-3xl font-extrabold tabular-nums">{toFa(cfg.dailyHours)}</p>
              <p className="text-[11px] text-slate-500">ساعت در روز</p>
            </div>
            <button onClick={() => stepHours(0.5)} className="grid h-12 w-12 place-items-center rounded-xl bg-brand-500 text-white shadow-md shadow-brand-500/30 active:scale-90" aria-label="زیاد کردن">
              <Plus size={20} />
            </button>
          </div>
        </div>

        <div>
          <span className="label">روزهای تعطیل هفته</span>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEK_ORDER.map((d) => {
              const off = cfg.offDays.includes(d);
              return (
                <button
                  key={d}
                  title={WEEKDAYS[d]}
                  onClick={() => toggleOff(d)}
                  className={cn(
                    "rounded-xl py-3 text-sm font-extrabold transition active:scale-90",
                    off
                      ? "bg-rose-500 text-white shadow-md shadow-rose-500/30"
                      : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                  )}
                >
                  {WEEKDAYS_SHORT[d]}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">قرمز = تعطیل، سبز = روز کاری</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-brand-50 p-3 dark:bg-brand-500/10">
            <p className="text-[11px] text-brand-700 dark:text-brand-200">ظرفیت هفتگی</p>
            <p className="mt-1 text-xl font-extrabold text-brand-800 dark:text-white">{formatHM(weekCap)}</p>
            <p className="text-[11px] text-slate-500">{toFa(7 - cfg.offDays.length)} روز کاری</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-200">میانگین ماهانه</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-800 dark:text-white">
              {formatHM(Math.round((weekCap * 52) / 12))}
            </p>
            <p className="text-[11px] text-slate-500">تقریبی</p>
          </div>
        </div>

        <div>
          <span className="label">نوع کار پیش‌فرض</span>
          <Segmented<WorkMode>
            value={cfg.defaultMode}
            onChange={(defaultMode) => patch({ defaultMode })}
            options={[
              { value: "physical", label: "حضوری", icon: <Building2 size={15} />, active: "bg-brand-600 text-white shadow-md" },
              { value: "remote", label: "ریموت", icon: <HomeIcon size={15} />, active: "bg-sky-500 text-white shadow-md" },
            ]}
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label !mb-0">مدت نگه‌داشتن دکمه ثبت</span>
            <span className="text-xs font-bold text-brand-600">{toFa((cfg.holdMs / 1000).toFixed(1).replace(".", "٫"))} ثانیه</span>
          </div>
          <input
            type="range"
            min={400}
            max={2000}
            step={100}
            value={cfg.holdMs}
            onChange={(e) => patch({ holdMs: Number(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold">یادآوری پایان ساعت کاری</p>
            <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
              وقتی ساعت کار امروزت تکمیل شد اعلان می‌دهد تا خروج یادت نرود
            </p>
          </div>
          <Switch
            label="یادآوری"
            checked={cfg.reminder}
            onChange={async (v) => {
              patch({ reminder: v });
              if (v) await ensureNotifPermission();
            }}
          />
        </div>
      </div>

      <SectionTitle>تعطیلات سفارشی</SectionTitle>
      <div className="card space-y-3 p-4">
        <p className="text-xs leading-6 text-slate-500 dark:text-slate-400">
          تعطیلی‌های رسمی یا مرخصی‌ها را اضافه کن تا هدف آن روز صفر حساب شود و در گزارش‌ها «کسری» نخورد.
        </p>
        <div className="flex items-end gap-2">
          <DateField className="flex-1" value={newHoliday} onChange={setNewHoliday} offDays={cfg.offDays} placeholder="انتخاب روز تعطیل" />
          <button
            disabled={!newHoliday}
            onClick={() => {
              if (newHoliday && !cfg.holidays.includes(newHoliday)) {
                patch({ holidays: [...cfg.holidays, newHoliday].sort() });
                toast("تعطیلی اضافه شد");
              }
              setNewHoliday(undefined);
            }}
            className="btn-primary !px-4 !py-3.5"
            aria-label="افزودن تعطیلی"
          >
            <CalendarPlus size={20} />
          </button>
        </div>
        {cfg.holidays.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {cfg.holidays.map((h) => (
              <span
                key={h}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 py-1.5 pl-2 pr-3 text-xs font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
              >
                {formatFullDate(dateOfKey(h))}
                <button onClick={() => patch({ holidays: cfg.holidays.filter((x) => x !== h) })} aria-label="حذف">
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <SectionTitle
        action={
          <button onClick={() => setShowMonths((s) => !s)} className="text-xs font-bold text-brand-600 dark:text-brand-300">
            {showMonths ? "بستن" : "نمایش"}
          </button>
        }
      >
        ظرفیت ساعت کاری ماه‌های {toFa(jy)}
      </SectionTitle>
      {showMonths && (
        <div className="card divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {MONTHS.map((m, i) => {
            const wd = monthWorkdays(jy, i + 1, cfg);
            return (
              <div key={m} className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="font-bold">{m}</span>
                <span className="text-xs text-slate-500">{toFa(wd)} روز کاری</span>
                <span className="font-extrabold tabular-nums">{formatDuration(wd * cfg.dailyHours * 60)}</span>
              </div>
            );
          })}
        </div>
      )}

      <SectionTitle>داده‌ها و پشتیبان‌گیری</SectionTitle>
      <div className="card space-y-4 p-4">
        <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-3 text-xs leading-6 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
          <ShieldCheck size={20} className="mt-0.5 shrink-0" />
          <p>
            همه داده‌ها فقط روی همین دستگاه ذخیره می‌شود ({toFa(entries.length)} ثبت) و به هیچ سرویس آنلاینی ارسال نمی‌شود.
            هر ثبت شناسه یکتا دارد؛ هنگام ورود فایل اکسل، ثبت‌های تکراری اضافه نمی‌شوند و ثبت‌های حذف‌شده برمی‌گردند.
          </p>
        </div>

        <div>
          <span className="label">خروجی اکسل (همه داده‌ها، با تاریخ شمسی)</span>
          <ExportButtons title="گزارش کامل ساعت کاری" prefix="worklog-all" />
        </div>

        <div>
          <span className="label">ورود اطلاعات (ایمپورت)</span>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])}
          />
          <button onClick={() => fileRef.current?.click()} className="btn-primary w-full">
            <FileUp size={18} /> انتخاب فایل اکسل یا پشتیبان
          </button>
          {report && (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-500/10">
                <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">{toFa(report.added)}</p>
                <p className="text-slate-500">اضافه شد</p>
              </div>
              <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800">
                <p className="text-lg font-extrabold">{toFa(report.duplicates)}</p>
                <p className="text-slate-500">تکراری (رد شد)</p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-3 dark:bg-amber-500/10">
                <p className="text-lg font-extrabold text-amber-700 dark:text-amber-300">{toFa(report.invalid)}</p>
                <p className="text-slate-500">نامعتبر</p>
              </div>
            </div>
          )}
        </div>

        <div>
          <span className="label">نسخه پشتیبان کامل (JSON شامل تنظیمات)</span>
          <div className="flex gap-2">
            <button onClick={() => backupJson(false)} className="btn-soft flex-1">
              <Save size={17} /> ذخیره پشتیبان
            </button>
            <button onClick={() => backupJson(true)} className="btn-soft flex-1">
              <FileDown size={17} /> ارسال
            </button>
          </div>
        </div>
      </div>

      <div className="card flex items-start gap-3 p-4 text-xs leading-6 text-slate-500 dark:text-slate-400">
        <Database size={20} className="mt-0.5 shrink-0 text-brand-500" />
        <p>
          پیشنهاد: هر چند وقت یک‌بار از بخش بالا خروجی اکسل یا پشتیبان بگیر تا اگر گوشی عوض کردی داده‌هایت را به‌راحتی
          برگردانی. در این نسخه، پاک‌کردن کلی داده‌ها عمداً وجود ندارد تا اطلاعات به‌اشتباه از بین نرود.
        </p>
      </div>
      <div className="flex justify-center pb-2">
        <Chip>ساعت‌کار · نسخه ۱٫۰</Chip>
      </div>
    </div>
  );
}
