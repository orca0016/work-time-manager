import type { Config, Entry, EntryType, WorkMode } from "./types";
import {
  addDays,
  dateOfKey,
  dateToJ,
  jKey,
  keyOfDate,
  keyOfTs,
  monthLen,
  jToDate,
  startOfDay,
  startOfJWeek,
  todayKey,
} from "./jalali";

/** ورودی که بیش از این مدت باز بماند، فراموش‌شده در نظر گرفته می‌شود */
export const MAX_OPEN_MIN = 16 * 60;

export type SessionStatus = "ok" | "open" | "missingOut" | "missingIn";

export interface Session {
  startId: string;
  endId?: string;
  startTs: number;
  endTs?: number;
  minutes: number;
  mode: WorkMode;
  status: SessionStatus;
}

export interface EntryInfo {
  minutes?: number;
  flag?: SessionStatus;
}

export interface DaySummary {
  key: string;
  date: Date;
  weekday: number;
  minutes: number;
  expected: number;
  offDay: boolean;
  overtime: number;
  deficit: number;
  sessions: Session[];
  entries: Entry[];
  info: Record<string, EntryInfo>;
  incomplete: boolean;
  hasOpen: boolean;
}

export interface Filter {
  weekdays: number[];
  from?: string;
  to?: string;
  mode: "all" | WorkMode;
  status: "all" | "complete" | "incomplete";
  type: "all" | EntryType;
  q: string;
}

export const EMPTY_FILTER: Filter = {
  weekdays: [],
  mode: "all",
  status: "all",
  type: "all",
  q: "",
};

export function sortEntries(list: Entry[]): Entry[] {
  return [...list].sort((a, b) => a.ts - b.ts || (a.type === "in" ? -1 : 1));
}

export function isOffDay(date: Date, cfg: Config): boolean {
  return cfg.offDays.includes(date.getDay()) || cfg.holidays.includes(keyOfDate(date));
}

export function expectedMinutes(date: Date, cfg: Config): number {
  return isOffDay(date, cfg) ? 0 : Math.round(cfg.dailyHours * 60);
}

export function buildSessions(sorted: Entry[], now: number): Session[] {
  const out: Session[] = [];
  let cur: Entry | null = null;
  for (const e of sorted) {
    if (e.type === "in") {
      if (cur) {
        out.push({
          startId: cur.id,
          startTs: cur.ts,
          minutes: 0,
          mode: cur.mode,
          status: "missingOut",
        });
      }
      cur = e;
    } else if (cur) {
      out.push({
        startId: cur.id,
        endId: e.id,
        startTs: cur.ts,
        endTs: e.ts,
        minutes: Math.max(0, Math.round((e.ts - cur.ts) / 60000)),
        mode: cur.mode,
        status: "ok",
      });
      cur = null;
    } else {
      out.push({
        startId: e.id,
        endId: e.id,
        startTs: e.ts,
        endTs: e.ts,
        minutes: 0,
        mode: e.mode,
        status: "missingIn",
      });
    }
  }
  if (cur) {
    const age = Math.max(0, Math.floor((now - cur.ts) / 60000));
    out.push({
      startId: cur.id,
      startTs: cur.ts,
      minutes: age <= MAX_OPEN_MIN ? age : 0,
      mode: cur.mode,
      status: age <= MAX_OPEN_MIN ? "open" : "missingOut",
    });
  }
  return out;
}

export function newDay(date: Date, cfg: Config): DaySummary {
  const d = startOfDay(date);
  const expected = expectedMinutes(d, cfg);
  return {
    key: keyOfDate(d),
    date: d,
    weekday: d.getDay(),
    minutes: 0,
    expected,
    offDay: isOffDay(d, cfg),
    overtime: 0,
    deficit: 0,
    sessions: [],
    entries: [],
    info: {},
    incomplete: false,
    hasOpen: false,
  };
}

function finalize(day: DaySummary) {
  day.entries.sort((a, b) => a.ts - b.ts || (a.type === "in" ? -1 : 1));
  day.incomplete = day.sessions.some((s) => s.status === "missingIn" || s.status === "missingOut");
  day.hasOpen = day.sessions.some((s) => s.status === "open");
  const diff = day.minutes - day.expected;
  if (day.offDay) {
    day.overtime = day.minutes;
    day.deficit = 0;
  } else {
    day.overtime = Math.max(0, diff);
    day.deficit = Math.max(0, -diff);
  }
}

/** ساخت خلاصه روزها (صعودی) از روی لیست ورود/خروج با اعمال فیلتر */
export function buildDays(
  all: Entry[],
  cfg: Config,
  now: number,
  f: Partial<Filter> = {}
): DaySummary[] {
  const filter: Filter = { ...EMPTY_FILTER, ...f };
  const sorted = sortEntries(all);
  const sessions = buildSessions(sorted, now);

  const info: Record<string, EntryInfo> = {};
  for (const s of sessions) {
    if (s.status === "ok") {
      info[s.endId!] = { minutes: s.minutes };
    } else if (s.status === "missingIn") {
      info[s.startId] = { flag: "missingIn" };
    } else {
      info[s.startId] = { flag: s.status };
    }
  }

  const q = filter.q.trim();
  const entries = sorted.filter((e) => {
    if (filter.mode !== "all" && e.mode !== filter.mode) return false;
    if (filter.type !== "all" && e.type !== filter.type) return false;
    if (q && !e.note.includes(q)) return false;
    return true;
  });

  const map = new Map<string, DaySummary>();
  const get = (key: string) => {
    let d = map.get(key);
    if (!d) {
      d = newDay(dateOfKey(key), cfg);
      map.set(key, d);
    }
    return d;
  };

  for (const e of entries) {
    const d = get(keyOfTs(e.ts));
    d.entries.push(e);
    if (info[e.id]) d.info[e.id] = info[e.id];
  }
  for (const s of sessions) {
    if (filter.mode !== "all" && s.mode !== filter.mode) continue;
    const key = keyOfTs(s.startTs);
    if (q || filter.type !== "all") {
      // در حالت جستجو فقط روزهایی که ورودی دارند
      if (!map.has(key)) continue;
    }
    const d = get(key);
    d.sessions.push(s);
    d.minutes += s.minutes;
  }

  let days = [...map.values()];
  days.forEach(finalize);

  days = days.filter((d) => {
    if (filter.weekdays.length && !filter.weekdays.includes(d.weekday)) return false;
    if (filter.from && d.key < filter.from) return false;
    if (filter.to && d.key > filter.to) return false;
    if (filter.status === "complete" && d.incomplete) return false;
    if (filter.status === "incomplete" && !d.incomplete) return false;
    return true;
  });
  days.sort((a, b) => (a.key < b.key ? -1 : 1));
  return days;
}

export function eachDay(from: Date, to: Date, cb: (d: Date) => void) {
  let d = startOfDay(from);
  const end = startOfDay(to).getTime();
  let guard = 0;
  while (d.getTime() <= end && guard++ < 4000) {
    cb(d);
    d = addDays(d, 1);
  }
}

export interface MonthStat {
  ym: string;
  jy: number;
  jm: number;
  minutes: number;
  workedDays: number;
  overtime: number;
  deficit: number;
  expected: number;
  underDays: number;
}

export interface Stats {
  totalMin: number;
  workedDays: number;
  avgMin: number;
  underDays: DaySummary[];
  overDays: DaySummary[];
  overtimeMin: number;
  deficitMin: number;
  expectedMin: number;
  absentKeys: string[];
  weeklyAvgMin: number;
  incompleteDays: number;
  months: MonthStat[];
}

export function computeStats(
  days: DaySummary[],
  cfg: Config,
  f: Partial<Filter>,
  now: number
): Stats {
  const today = startOfDay(new Date(now));
  const worked = days.filter((d) => d.minutes > 0);
  const totalMin = worked.reduce((a, d) => a + d.minutes, 0);
  const underDays = days
    .filter((d) => !d.offDay && d.expected > 0 && d.minutes < d.expected && !d.hasOpen)
    .sort((a, b) => (a.key < b.key ? 1 : -1));
  const overDays = days.filter((d) => d.overtime > 0);
  const overtimeMin = days.reduce((a, d) => a + d.overtime, 0);
  const deficitMin = days.reduce((a, d) => a + d.deficit, 0);

  const hasDays = days.length > 0;
  const fromDate = f.from ? dateOfKey(f.from) : hasDays ? dateOfKey(days[0].key) : null;
  let toDate = f.to ? dateOfKey(f.to) : today;
  if (toDate.getTime() > today.getTime()) toDate = today;

  const keysWithEntries = new Set(days.map((d) => d.key));
  const wdFilter = f.weekdays ?? [];
  let expectedMin = 0;
  const absentKeys: string[] = [];
  const monthMap = new Map<string, MonthStat>();
  const getMonth = (jy: number, jm: number) => {
    const ym = `${jy}-${String(jm).padStart(2, "0")}`;
    let m = monthMap.get(ym);
    if (!m) {
      m = { ym, jy, jm, minutes: 0, workedDays: 0, overtime: 0, deficit: 0, expected: 0, underDays: 0 };
      monthMap.set(ym, m);
    }
    return m;
  };

  if (fromDate) {
    eachDay(fromDate, toDate, (d) => {
      if (wdFilter.length && !wdFilter.includes(d.getDay())) return;
      const exp = expectedMinutes(d, cfg);
      if (exp === 0) return;
      expectedMin += exp;
      const j = dateToJ(d);
      getMonth(j.jy, j.jm).expected += exp;
      if (!keysWithEntries.has(keyOfDate(d))) absentKeys.push(keyOfDate(d));
    });
  }

  for (const d of days) {
    const j = dateToJ(d.date);
    const m = getMonth(j.jy, j.jm);
    m.minutes += d.minutes;
    if (d.minutes > 0) m.workedDays++;
    m.overtime += d.overtime;
    m.deficit += d.deficit;
    if (!d.offDay && d.expected > 0 && d.minutes < d.expected && !d.hasOpen) m.underDays++;
  }

  const weeks = new Set<string>();
  for (const d of worked) weeks.add(keyOfDate(startOfJWeek(d.date)));

  return {
    totalMin,
    workedDays: worked.length,
    avgMin: worked.length ? totalMin / worked.length : 0,
    underDays,
    overDays,
    overtimeMin,
    deficitMin,
    expectedMin,
    absentKeys: absentKeys.reverse(),
    weeklyAvgMin: weeks.size ? totalMin / weeks.size : 0,
    incompleteDays: days.filter((d) => d.incomplete).length,
    months: [...monthMap.values()].sort((a, b) => (a.ym < b.ym ? 1 : -1)),
  };
}

export function weeklyCapacityMin(cfg: Config): number {
  return Math.round(cfg.dailyHours * 60) * (7 - cfg.offDays.length);
}

export function monthWorkdays(jy: number, jm: number, cfg: Config): number {
  let n = 0;
  for (let d = 1; d <= monthLen(jy, jm); d++) {
    if (!isOffDay(jToDate({ jy, jm, jd: d }), cfg)) n++;
  }
  return n;
}

export function currentWeekRange(now = new Date()) {
  const start = startOfJWeek(now);
  return { from: keyOfDate(start), to: keyOfDate(addDays(start, 6)) };
}

export function monthRange(jy: number, jm: number) {
  return {
    from: jKey({ jy, jm, jd: 1 }),
    to: jKey({ jy, jm, jd: monthLen(jy, jm) }),
  };
}

export { todayKey };
