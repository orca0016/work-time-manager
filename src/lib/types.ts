export type EntryType = "in" | "out";
export type WorkMode = "physical" | "remote";
export type ThemePref = "light" | "dark" | "system";

export interface Entry {
  id: string;
  /** epoch ms (دقیقه‌ای گرد می‌شود) */
  ts: number;
  type: EntryType;
  mode: WorkMode;
  note: string;
  /** ثبت دستی (فراموش‌شده / دستی) */
  manual: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Config {
  /** ساعت کار روزانه (هدف) */
  dailyHours: number;
  /** روزهای تعطیل هفته به صورت Date.getDay() (۰=یکشنبه … ۶=شنبه) */
  offDays: number[];
  /** تعطیلات سفارشی به صورت کلید شمسی YYYY-MM-DD */
  holidays: string[];
  theme: ThemePref;
  defaultMode: WorkMode;
  /** مدت نگه‌داشتن دکمه (میلی‌ثانیه) */
  holdMs: number;
  /** یادآوری خروج */
  reminder: boolean;
}

export const DEFAULT_CONFIG: Config = {
  dailyHours: 8,
  offDays: [5],
  holidays: [],
  theme: "system",
  defaultMode: "physical",
  holdMs: 900,
  reminder: true,
};

export const MODE_LABEL: Record<WorkMode, string> = {
  physical: "حضوری",
  remote: "ریموت",
};
export const TYPE_LABEL: Record<EntryType, string> = {
  in: "ورود",
  out: "خروج",
};
