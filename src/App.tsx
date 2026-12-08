import { useEffect, useState } from "react";
import { BarChart3, Fingerprint, ListChecks, Plus, Settings as SettingsIcon } from "lucide-react";
import { StoreProvider, useStore } from "./store";
import { EditorProvider, useEditor } from "./components/EntryEditor";
import Home from "./pages/Home";
import Logs from "./pages/Logs";
import Analysis from "./pages/Analysis";
import Settings from "./pages/Settings";
import { buildSessions, MAX_OPEN_MIN } from "./lib/calc";
import { keyOfTs, formatTime } from "./lib/jalali";
import { cancelExitReminder, scheduleExitReminder } from "./lib/notify";
import { useNow } from "./lib/hooks";
import { cn } from "./utils/cn";

type Tab = "home" | "logs" | "analysis" | "settings";

const TABS: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
  { id: "home", label: "خانه", icon: Fingerprint },
  { id: "logs", label: "ثبت‌ها", icon: ListChecks },
  { id: "analysis", label: "تحلیل", icon: BarChart3 },
  { id: "settings", label: "تنظیمات", icon: SettingsIcon },
];

/** زمان‌بندی یادآوری و اعلان درون‌برنامه‌ای پایان ساعت کاری */
function Reminders() {
  const { entries, cfg, toast } = useStore();
  const now = useNow(30000);
  const last = entries[entries.length - 1];

  const completedBefore = (() => {
    if (!last || last.type !== "in") return 0;
    const key = keyOfTs(last.ts);
    return buildSessions(entries, now)
      .filter((s) => s.status === "ok" && keyOfTs(s.startTs) === key)
      .reduce((a, s) => a + s.minutes, 0);
  })();
  const remaining = Math.max(1, Math.round(cfg.dailyHours * 60) - completedBefore);

  useEffect(() => {
    if (last && last.type === "in" && cfg.reminder) {
      scheduleExitReminder(last.ts + remaining * 60000);
    } else {
      cancelExitReminder();
    }
  }, [last?.id, last?.type, cfg.reminder, remaining]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!cfg.reminder || !last || last.type !== "in") return;
    const age = (now - last.ts) / 60000;
    if (age > MAX_OPEN_MIN) return;
    const k = `worklog.notified.${last.id}`;
    if (age >= remaining && !localStorage.getItem(k)) {
      localStorage.setItem(k, "1");
      toast(`ساعت کاری امروزت تکمیل شد (از ${formatTime(last.ts)}). خروج یادت نره!`, "info");
      navigator.vibrate?.([100, 60, 100]);
    }
  }, [now, last, remaining, cfg.reminder, toast]);

  return null;
}

function Shell() {
  const [tab, setTab] = useState<Tab>("home");
  const { openNew } = useEditor();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-300/40 blur-3xl dark:bg-brand-600/20" />
        <div className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-sky-200/50 blur-3xl dark:bg-sky-600/10" />
        <div className="absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-fuchsia-200/40 blur-3xl dark:bg-fuchsia-600/10" />
      </div>
      <Reminders />

      <main
        className="mx-auto w-full max-w-lg px-4"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 8px)",
          paddingBottom: "calc(env(safe-area-inset-bottom) + 150px)",
        }}
      >
        {tab === "home" && <Home />}
        {tab === "logs" && <Logs />}
        {tab === "analysis" && <Analysis />}
        {tab === "settings" && <Settings />}
      </main>

      {/* دکمه شناور ثبت دستی */}
      <button
        onClick={() => openNew()}
        aria-label="ثبت دستی ورود یا خروج"
        className="fixed left-5 z-40 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-white shadow-[0_12px_30px_-6px_rgba(103,69,230,0.7)] ring-4 ring-white/70 transition active:scale-90 dark:ring-slate-900/70"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}
      >
        <Plus size={30} strokeWidth={2.4} />
      </button>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/60 bg-white/85 backdrop-blur-xl dark:border-white/5 dark:bg-slate-950/85"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-lg px-2 py-2">
          {TABS.map(({ id, label, icon: Icon }) => {
            const on = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                aria-current={on ? "page" : undefined}
                className="flex flex-1 flex-col items-center gap-1 py-1"
              >
                <span
                  className={cn(
                    "grid h-8 w-14 place-items-center rounded-full transition-all",
                    on
                      ? "bg-brand-500 text-white shadow-md shadow-brand-500/40"
                      : "text-slate-400 dark:text-slate-500"
                  )}
                >
                  <Icon size={20} />
                </span>
                <span
                  className={cn(
                    "text-[11px] font-bold",
                    on ? "text-brand-700 dark:text-brand-200" : "text-slate-400 dark:text-slate-500"
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <EditorProvider>
        <Shell />
      </EditorProvider>
    </StoreProvider>
  );
}
