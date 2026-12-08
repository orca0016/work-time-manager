import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Info, TriangleAlert, XCircle } from "lucide-react";
import { DEFAULT_CONFIG, type Config, type Entry } from "./lib/types";
import { sortEntries } from "./lib/calc";
import { cn } from "./utils/cn";

const K_ENTRIES = "worklog.v1.entries";
const K_BACKUP = "worklog.v1.entries.bak";
const K_CONFIG = "worklog.v1.config";

export type ToastKind = "success" | "info" | "warn" | "error";
interface Toast {
  id: number;
  msg: string;
  kind: ToastKind;
  action?: { label: string; run: () => void };
}

export interface MergeResult {
  added: number;
  duplicates: number;
}

interface Store {
  entries: Entry[]; // مرتب‌شده صعودی
  cfg: Config;
  setCfg: (patch: Partial<Config>) => void;
  addEntry: (e: Omit<Entry, "id" | "createdAt" | "updatedAt">) => Entry;
  updateEntry: (id: string, patch: Partial<Entry>) => void;
  deleteEntry: (id: string) => void;
  mergeEntries: (list: Entry[]) => MergeResult;
  toast: (msg: string, kind?: ToastKind, action?: Toast["action"]) => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("Store missing");
  return s;
}

const roundMin = (ts: number) => ts - (ts % 60000);

export function newId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && "randomUUID" in c) return c.randomUUID();
  return "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function loadEntries(): Entry[] {
  for (const k of [K_ENTRIES, K_BACKUP]) {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return sortEntries(parsed as Entry[]);
      }
    } catch {
      /* try next */
    }
  }
  return [];
}

function loadConfig(): Config {
  try {
    const raw = localStorage.getItem(K_CONFIG);
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return DEFAULT_CONFIG;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>(loadEntries);
  const [cfg, setCfgState] = useState<Config>(loadConfig);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  // ذخیره‌سازی پایدار (محلی)
  useEffect(() => {
    try {
      const json = JSON.stringify(entries);
      localStorage.setItem(K_ENTRIES, json);
      localStorage.setItem(K_BACKUP, json);
    } catch {
      /* ignore */
    }
  }, [entries]);
  useEffect(() => {
    try {
      localStorage.setItem(K_CONFIG, JSON.stringify(cfg));
    } catch {
      /* ignore */
    }
  }, [cfg]);
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);

  // تم
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = cfg.theme === "dark" || (cfg.theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#0b1020" : "#f6f5ff");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [cfg.theme]);

  const toast = useCallback<Store["toast"]>((msg, kind = "success", action) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, msg, kind, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 6000 : 3200);
  }, []);

  const setCfg = useCallback((patch: Partial<Config>) => setCfgState((c) => ({ ...c, ...patch })), []);

  const addEntry = useCallback<Store["addEntry"]>((e) => {
    const now = Date.now();
    const full: Entry = { ...e, ts: roundMin(e.ts), id: newId(), createdAt: now, updatedAt: now };
    setEntries((list) => sortEntries([...list, full]));
    return full;
  }, []);

  const updateEntry = useCallback((id: string, patch: Partial<Entry>) => {
    setEntries((list) =>
      sortEntries(
        list.map((x) =>
          x.id === id
            ? { ...x, ...patch, ts: patch.ts !== undefined ? roundMin(patch.ts) : x.ts, updatedAt: Date.now() }
            : x
        )
      )
    );
  }, []);

  const deleteEntry = useCallback(
    (id: string) => {
      const target = entriesRef.current.find((x) => x.id === id);
      if (!target) return;
      setEntries((list) => list.filter((x) => x.id !== id));
      toast("ثبت حذف شد", "info", {
        label: "بازگردانی",
        run: () => setEntries((list) => (list.some((x) => x.id === id) ? list : sortEntries([...list, target]))),
      });
    },
    [toast]
  );

  const mergeEntries = useCallback((incoming: Entry[]): MergeResult => {
    const current = entriesRef.current;
    const ids = new Set(current.map((e) => e.id));
    const sig = new Set(current.map((e) => `${e.ts}|${e.type}`));
    const fresh: Entry[] = [];
    let duplicates = 0;
    for (const e of incoming) {
      const s = `${e.ts}|${e.type}`;
      if (ids.has(e.id) || sig.has(s)) {
        duplicates++;
        continue;
      }
      ids.add(e.id);
      sig.add(s);
      fresh.push(e);
    }
    if (fresh.length) setEntries((list) => sortEntries([...list, ...fresh]));
    return { added: fresh.length, duplicates };
  }, []);

  const value = useMemo<Store>(
    () => ({ entries, cfg, setCfg, addEntry, updateEntry, deleteEntry, mergeEntries, toast }),
    [entries, cfg, setCfg, addEntry, updateEntry, deleteEntry, mergeEntries, toast]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-4"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "toast-in pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl backdrop-blur",
              t.kind === "success" && "bg-emerald-600/95",
              t.kind === "info" && "bg-slate-800/95 dark:bg-slate-700/95",
              t.kind === "warn" && "bg-amber-500/95",
              t.kind === "error" && "bg-rose-600/95"
            )}
          >
            {t.kind === "success" && <CheckCircle2 size={20} className="shrink-0" />}
            {t.kind === "info" && <Info size={20} className="shrink-0" />}
            {t.kind === "warn" && <TriangleAlert size={20} className="shrink-0" />}
            {t.kind === "error" && <XCircle size={20} className="shrink-0" />}
            <span className="flex-1 leading-6">{t.msg}</span>
            {t.action && (
              <button
                onClick={() => {
                  t.action!.run();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
                className="rounded-lg bg-white/20 px-3 py-1 text-xs font-bold hover:bg-white/30"
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
