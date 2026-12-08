import * as jalaali from "jalaali-js";

export interface JDate {
  jy: number;
  jm: number;
  jd: number;
}

export const MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/** بر اساس Date.getDay() : ۰=یکشنبه … ۶=شنبه */
export const WEEKDAYS = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنج‌شنبه",
  "جمعه",
  "شنبه",
];
export const WEEKDAYS_SHORT = ["ی", "د", "س", "چ", "پ", "ج", "ش"];
/** ترتیب نمایش هفته ایرانی (شنبه اول) بر حسب getDay */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function toFa(v: number | string): string {
  return String(v).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

export function faToEn(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

export function dateToJ(d: Date): JDate {
  return jalaali.toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function jToDate(j: JDate, h = 0, m = 0): Date {
  const g = jalaali.toGregorian(j.jy, j.jm, j.jd);
  return new Date(g.gy, g.gm - 1, g.gd, h, m, 0, 0);
}

export function monthLen(jy: number, jm: number): number {
  return jalaali.jalaaliMonthLength(jy, jm);
}

export function jKey(j: JDate): string {
  return `${j.jy}-${pad2(j.jm)}-${pad2(j.jd)}`;
}

export function keyOfDate(d: Date): string {
  return jKey(dateToJ(d));
}

export function keyOfTs(ts: number): string {
  return keyOfDate(new Date(ts));
}

export function parseKey(key: string): JDate {
  const [jy, jm, jd] = key.split("-").map(Number);
  return { jy, jm, jd };
}

export function dateOfKey(key: string): Date {
  return jToDate(parseKey(key));
}

export function todayKey(): string {
  return keyOfDate(new Date());
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0, 0);
  return startOfDay(x);
}

/** ابتدای هفته ایرانی (شنبه) */
export function startOfJWeek(d: Date): Date {
  const diff = (d.getDay() + 1) % 7;
  return addDays(startOfDay(d), -diff);
}

export function formatJ(j: JDate, withYear = true): string {
  return `${toFa(j.jd)} ${MONTHS[j.jm - 1]}${withYear ? " " + toFa(j.jy) : ""}`;
}

export function formatKey(key: string, withYear = true): string {
  return formatJ(parseKey(key), withYear);
}

export function formatDate(d: Date, withYear = true): string {
  return formatJ(dateToJ(d), withYear);
}

export function formatNumericKey(key: string): string {
  const j = parseKey(key);
  return toFa(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`);
}

export function formatFullDate(d: Date): string {
  return `${WEEKDAYS[d.getDay()]} ${formatDate(d)}`;
}

export function formatTime(ts: number | Date): string {
  const d = typeof ts === "number" ? new Date(ts) : ts;
  return toFa(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`);
}

export function timeInputValue(ts: number): string {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** مدت به شکل «۸ ساعت و ۳۰ دقیقه» */
export function formatDuration(min: number): string {
  const sign = min < 0 ? "-" : "";
  const m = Math.round(Math.abs(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0 && r === 0) return toFa(0) + " دقیقه";
  if (h === 0) return `${sign}${toFa(r)} دقیقه`;
  if (r === 0) return `${sign}${toFa(h)} ساعت`;
  return `${sign}${toFa(h)} ساعت و ${toFa(r)} دقیقه`;
}

/** مدت فشرده «۸:۳۰» */
export function formatHM(min: number): string {
  const sign = min < 0 ? "-" : "";
  const m = Math.round(Math.abs(min));
  return `${sign}${toFa(Math.floor(m / 60))}:${toFa(pad2(m % 60))}`;
}

export function formatHoursDecimal(min: number, digits = 1): string {
  const v = Math.round((min / 60) * 10 ** digits) / 10 ** digits;
  return toFa(String(v).replace(".", "٫"));
}

/** تبدیل «۱۴۰۳/۰۷/۱۴» یا «1403-7-14» به کلید شمسی */
export function parseJalaliString(s: string): string | null {
  const t = faToEn(String(s)).trim();
  const m = t.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jm < 1 || jm > 12 || jd < 1 || jd > monthLen(jy, jm)) return null;
  return jKey({ jy, jm, jd });
}

export function jalaliSlash(ts: number): string {
  const j = dateToJ(new Date(ts));
  return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
}

export function combine(key: string, hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return jToDate(parseKey(key), h || 0, m || 0).getTime();
}
