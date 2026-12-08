import * as XLSX from "xlsx";
import type { Config, Entry, EntryType, WorkMode } from "./types";
import { MODE_LABEL, TYPE_LABEL } from "./types";
import { buildDays, computeStats, sortEntries, type Filter } from "./calc";
import {
  MONTHS,
  WEEKDAYS,
  combine,
  faToEn,
  formatHM,
  jalaliSlash,
  keyOfTs,
  parseJalaliString,
  pad2,
} from "./jalali";

const SHEET_RAW: string = "ورود و خروج";
const SHEET_DAILY = "گزارش روزانه";
const SHEET_MONTHLY = "گزارش ماهانه";
const SHEET_INFO = "خلاصه";

const H = {
  type: "نوع",
  date: "تاریخ شمسی",
  time: "ساعت",
  weekday: "روز هفته",
  mode: "نوع کار",
  manual: "ثبت دستی",
  note: "توضیح",
  duration: "مدت جلسه (ساعت:دقیقه)",
  id: "شناسه یکتا",
  iso: "زمان میلادی (ISO)",
};

const hours = (min: number) => Math.round((min / 60) * 100) / 100;

function sheetFrom(rows: Record<string, string | number>[], headers: string[], widths: number[]) {
  const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
  ws["!cols"] = widths.map((wch) => ({ wch }));
  return ws;
}

export interface ExportOptions {
  entries: Entry[];
  cfg: Config;
  filter?: Partial<Filter>;
  title?: string;
}

export function buildWorkbookBytes({ entries, cfg, filter = {}, title }: ExportOptions): ArrayBuffer {
  const now = Date.now();
  const sorted = sortEntries(entries);
  const days = buildDays(sorted, cfg, now, filter);
  const stats = computeStats(days, cfg, filter, now);

  // شیت ورود و خروج (برای ایمپورت)
  const allowedIds = new Set<string>();
  days.forEach((d) => d.entries.forEach((e) => allowedIds.add(e.id)));
  const info: Record<string, { minutes?: number }> = {};
  days.forEach((d) => Object.assign(info, d.info));

  const hasFilter =
    !!filter.from || !!filter.to || !!filter.weekdays?.length || (filter.mode && filter.mode !== "all") || (filter.status && filter.status !== "all");
  const rawEntries = hasFilter ? sorted.filter((e) => allowedIds.has(e.id)) : sorted;

  const rawRows = rawEntries.map((e) => ({
    [H.type]: TYPE_LABEL[e.type],
    [H.date]: jalaliSlash(e.ts),
    [H.time]: `${pad2(new Date(e.ts).getHours())}:${pad2(new Date(e.ts).getMinutes())}`,
    [H.weekday]: WEEKDAYS[new Date(e.ts).getDay()],
    [H.mode]: MODE_LABEL[e.mode],
    [H.manual]: e.manual ? "بله" : "خیر",
    [H.note]: e.note,
    [H.duration]: info[e.id]?.minutes !== undefined ? formatHMLatin(info[e.id].minutes!) : "",
    [H.id]: e.id,
    [H.iso]: new Date(e.ts).toISOString(),
  }));

  const wsRaw = sheetFrom(rawRows, Object.values(H), [8, 13, 8, 12, 10, 10, 30, 20, 38, 26]);

  // گزارش روزانه
  const dailyRows = [...days]
    .sort((a, b) => (a.key < b.key ? 1 : -1))
    .map((d) => ({
      "تاریخ شمسی": jalaliSlash(d.date.getTime()),
      "روز هفته": WEEKDAYS[d.weekday],
      "تعداد ثبت": d.entries.length,
      "ساعت کاری (ساعت:دقیقه)": formatHMLatin(d.minutes),
      "ساعت کاری (اعشاری)": hours(d.minutes),
      "هدف روز (ساعت)": hours(d.expected),
      "اضافه‌کاری (ساعت)": hours(d.overtime),
      "کسری (ساعت)": hours(d.deficit),
      "وضعیت": d.offDay
        ? d.minutes > 0
          ? "کار در روز تعطیل (اضافه‌کاری)"
          : "تعطیل"
        : d.incomplete
        ? "ورود/خروج ناقص"
        : d.overtime > 0
        ? "اضافه‌کاری"
        : d.deficit > 0
        ? "کمتر از هدف"
        : "کامل",
      "حضوری (ساعت)": hours(d.sessions.filter((s) => s.mode === "physical").reduce((a, s) => a + s.minutes, 0)),
      "ریموت (ساعت)": hours(d.sessions.filter((s) => s.mode === "remote").reduce((a, s) => a + s.minutes, 0)),
    }));
  const dailyHeaders = [
    "تاریخ شمسی",
    "روز هفته",
    "تعداد ثبت",
    "ساعت کاری (ساعت:دقیقه)",
    "ساعت کاری (اعشاری)",
    "هدف روز (ساعت)",
    "اضافه‌کاری (ساعت)",
    "کسری (ساعت)",
    "وضعیت",
    "حضوری (ساعت)",
    "ریموت (ساعت)",
  ];
  const wsDaily = sheetFrom(dailyRows, dailyHeaders, [13, 12, 10, 22, 18, 14, 16, 12, 28, 14, 14]);

  // گزارش ماهانه
  const monthlyHeaders = [
    "سال",
    "ماه",
    "روزهای کاری انجام‌شده",
    "مجموع ساعت کاری",
    "هدف ماه (ساعت)",
    "اضافه‌کاری (ساعت)",
    "کسری (ساعت)",
    "میانگین روزانه (ساعت)",
    "روزهای کمتر از هدف",
  ];
  const monthlyRows = stats.months.map((m) => ({
    "سال": m.jy,
    "ماه": MONTHS[m.jm - 1],
    "روزهای کاری انجام‌شده": m.workedDays,
    "مجموع ساعت کاری": hours(m.minutes),
    "هدف ماه (ساعت)": hours(m.expected),
    "اضافه‌کاری (ساعت)": hours(m.overtime),
    "کسری (ساعت)": hours(m.deficit),
    "میانگین روزانه (ساعت)": m.workedDays ? hours(m.minutes / m.workedDays) : 0,
    "روزهای کمتر از هدف": m.underDays,
  }));
  const wsMonthly = sheetFrom(monthlyRows, monthlyHeaders, [8, 12, 20, 18, 14, 16, 12, 20, 18]);

  // خلاصه
  const exportedAt = jalaliSlash(now) + " " + pad2(new Date(now).getHours()) + ":" + pad2(new Date(now).getMinutes());
  const infoRows: Record<string, string | number>[] = [
    { "عنوان": "گزارش", "مقدار": title || "گزارش ساعت کاری شخصی" },
    { "عنوان": "تاریخ تهیه گزارش", "مقدار": exportedAt },
    { "عنوان": "بازه", "مقدار": `${filter.from ? filter.from.replace(/-/g, "/") : "ابتدا"} تا ${filter.to ? filter.to.replace(/-/g, "/") : "امروز"}` },
    { "عنوان": "هدف ساعت کار روزانه", "مقدار": cfg.dailyHours },
    { "عنوان": "روزهای تعطیل هفته", "مقدار": cfg.offDays.map((d) => WEEKDAYS[d]).join("، ") || "—" },
    { "عنوان": "مجموع ساعت کاری", "مقدار": hours(stats.totalMin) },
    { "عنوان": "تعداد روزهای کاری انجام‌شده", "مقدار": stats.workedDays },
    { "عنوان": "میانگین ساعت کار در روز", "مقدار": hours(stats.avgMin) },
    { "عنوان": "تعداد روزهای کمتر از هدف", "مقدار": stats.underDays.length },
    { "عنوان": "مجموع اضافه‌کاری (ساعت)", "مقدار": hours(stats.overtimeMin) },
    { "عنوان": "مجموع کسری (ساعت)", "مقدار": hours(stats.deficitMin) },
    { "عنوان": "روزهای کاری بدون ثبت", "مقدار": stats.absentKeys.length },
    { "عنوان": "تعداد کل ورود/خروج", "مقدار": rawRows.length },
  ];
  const wsInfo = sheetFrom(infoRows, ["عنوان", "مقدار"], [32, 40]);

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, wsInfo, SHEET_INFO);
  XLSX.utils.book_append_sheet(wb, wsDaily, SHEET_DAILY);
  XLSX.utils.book_append_sheet(wb, wsMonthly, SHEET_MONTHLY);
  XLSX.utils.book_append_sheet(wb, wsRaw, SHEET_RAW);
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return out;
}

function formatHMLatin(min: number): string {
  const m = Math.round(Math.abs(min));
  return `${Math.floor(m / 60)}:${pad2(m % 60)}`;
}

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function exportFileName(prefix = "worklog"): string {
  return `${prefix}-${jalaliSlash(Date.now()).replace(/\//g, "-")}.xlsx`;
}

/* ---------- Import ---------- */

export interface ParsedImport {
  entries: Entry[];
  invalid: number;
}

function cellToMinutes(v: unknown): string | null {
  if (typeof v === "number") {
    const total = Math.round((v % 1) * 1440);
    return `${pad2(Math.floor(total / 60) % 24)}:${pad2(total % 60)}`;
  }
  if (typeof v === "string") {
    const m = faToEn(v).match(/(\d{1,2})\s*[:٫.]\s*(\d{1,2})/);
    if (m) return `${pad2(Number(m[1]))}:${pad2(Number(m[2]))}`;
  }
  return null;
}

export function parseWorkbook(buf: ArrayBuffer): ParsedImport {
  const wb = XLSX.read(buf, { type: "array" });
  let sheetName = wb.SheetNames.find((n) => n === SHEET_RAW);
  if (!sheetName) {
    sheetName = wb.SheetNames.find((n) => {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[n]);
      return rows.length > 0 && (H.id in rows[0] || H.date in rows[0]);
    });
  }
  if (!sheetName) throw new Error("شیت «ورود و خروج» در فایل پیدا نشد");
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName]);
  const entries: Entry[] = [];
  let invalid = 0;
  const now = Date.now();

  for (const r of rows) {
    const typeRaw = String(r[H.type] ?? "");
    const type: EntryType | null = typeRaw.includes("ورود") ? "in" : typeRaw.includes("خروج") ? "out" : null;
    let ts = NaN;
    const iso = r[H.iso];
    if (iso) ts = Date.parse(String(iso));
    if (Number.isNaN(ts)) {
      const key = parseJalaliString(String(r[H.date] ?? ""));
      const hhmm = cellToMinutes(r[H.time]);
      if (key && hhmm) ts = combine(key, hhmm);
    }
    if (!type || Number.isNaN(ts)) {
      invalid++;
      continue;
    }
    ts = ts - (ts % 60000);
    const modeRaw = String(r[H.mode] ?? "");
    const mode: WorkMode = modeRaw.includes("ریموت") || modeRaw.includes("دورکار") ? "remote" : "physical";
    const id = r[H.id] ? String(r[H.id]) : `imp-${ts}-${type}`;
    entries.push({
      id,
      ts,
      type,
      mode,
      note: String(r[H.note] ?? ""),
      manual: String(r[H.manual] ?? "") === "بله",
      createdAt: now,
      updatedAt: now,
    });
  }
  // sanity: keyOfTs used to validate
  entries.forEach((e) => keyOfTs(e.ts));
  return { entries, invalid };
}

export { formatHM };
