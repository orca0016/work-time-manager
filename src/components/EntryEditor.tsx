import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Building2, Clock, Home as HomeIcon, LogIn, LogOut, Save, Trash2 } from "lucide-react";
import { Chip, Segmented, Sheet } from "./ui";
import { DateField } from "./JalaliPicker";
import { useStore } from "../store";
import type { Entry, EntryType, WorkMode } from "../lib/types";
import {
  addDays,
  combine,
  formatFullDate,
  dateOfKey,
  keyOfDate,
  keyOfTs,
  timeInputValue,
  todayKey,
} from "../lib/jalali";

export interface EditorDefaults {
  type?: EntryType;
  dateKey?: string;
  mode?: WorkMode;
  time?: string;
}

interface EditorApi {
  openNew: (d?: EditorDefaults) => void;
  openEdit: (e: Entry) => void;
}

const Ctx = createContext<EditorApi | null>(null);
export const useEditor = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("EditorProvider missing");
  return c;
};

type State = { kind: "new"; defaults: EditorDefaults } | { kind: "edit"; entry: Entry } | null;

export function EditorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(null);
  const api = useMemo<EditorApi>(
    () => ({
      openNew: (defaults = {}) => setState({ kind: "new", defaults }),
      openEdit: (entry) => setState({ kind: "edit", entry }),
    }),
    []
  );
  const close = useCallback(() => setState(null), []);
  return (
    <Ctx.Provider value={api}>
      {children}
      <EntryEditorSheet state={state} onClose={close} />
    </Ctx.Provider>
  );
}

function EntryEditorSheet({ state, onClose }: { state: State; onClose: () => void }) {
  const { entries, cfg, addEntry, updateEntry, deleteEntry, toast } = useStore();
  const open = state !== null;

  const [type, setType] = useState<EntryType>("in");
  const [dateKey, setDateKey] = useState(todayKey());
  const [time, setTime] = useState("08:00");
  const [mode, setMode] = useState<WorkMode>("physical");
  const [note, setNote] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (!state) return;
    setConfirmDel(false);
    if (state.kind === "edit") {
      const e = state.entry;
      setType(e.type);
      setDateKey(keyOfTs(e.ts));
      setTime(timeInputValue(e.ts));
      setMode(e.mode);
      setNote(e.note);
    } else {
      const last = entries[entries.length - 1];
      const d = state.defaults;
      setType(d.type ?? (last && last.type === "in" ? "out" : "in"));
      setDateKey(d.dateKey ?? todayKey());
      setTime(d.time ?? timeInputValue(Date.now()));
      setMode(d.mode ?? cfg.defaultMode);
      setNote("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const isEdit = state?.kind === "edit";
  const today = todayKey();
  const yesterday = keyOfDate(addDays(new Date(), -1));

  const save = () => {
    if (!time) return toast("ساعت را وارد کنید", "warn");
    const ts = combine(dateKey, time);
    if (ts > Date.now() + 60000) return toast("زمان انتخاب‌شده در آینده است", "warn");
    if (state?.kind === "edit") {
      updateEntry(state.entry.id, { type, ts, mode, note: note.trim() });
      toast("تغییرات ذخیره شد");
    } else {
      addEntry({ type, ts, mode, note: note.trim(), manual: true });
      toast(`${type === "in" ? "ورود" : "خروج"} دستی ثبت شد`);
    }
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEdit ? "ویرایش ثبت" : "ثبت دستی ورود / خروج"}
      footer={
        <div className="flex gap-3">
          <button onClick={save} className="btn-primary flex-1">
            <Save size={18} /> {isEdit ? "ذخیره تغییرات" : "ثبت"}
          </button>
          {isEdit && (
            <button
              onClick={() => {
                if (!confirmDel) return setConfirmDel(true);
                deleteEntry(state!.entry.id);
                onClose();
              }}
              className={
                "flex items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition active:scale-95 " +
                (confirmDel ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300")
              }
            >
              <Trash2 size={18} /> {confirmDel ? "مطمئنی؟" : "حذف"}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5 pb-2 pt-1">
        {!isEdit && (
          <p className="rounded-2xl bg-brand-50 px-4 py-3 text-xs leading-6 text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
            برای زمان‌هایی که ثبت نکرده‌ای، تاریخ و ساعت واقعی را انتخاب کن. این ثبت با برچسب «دستی» نشان داده می‌شود.
          </p>
        )}

        <div>
          <span className="label">نوع ثبت</span>
          <Segmented<EntryType>
            value={type}
            onChange={setType}
            options={[
              {
                value: "in",
                label: "ورود",
                icon: <LogIn size={16} />,
                active: "bg-emerald-500 text-white shadow-md shadow-emerald-500/30",
              },
              {
                value: "out",
                label: "خروج",
                icon: <LogOut size={16} />,
                active: "bg-rose-500 text-white shadow-md shadow-rose-500/30",
              },
            ]}
          />
        </div>

        <div>
          <span className="label">تاریخ (شمسی)</span>
          <div className="mb-2 flex gap-2">
            <Chip active={dateKey === today} onClick={() => setDateKey(today)}>
              امروز
            </Chip>
            <Chip active={dateKey === yesterday} onClick={() => setDateKey(yesterday)}>
              دیروز
            </Chip>
            <Chip active={dateKey !== today && dateKey !== yesterday}>سفارشی</Chip>
          </div>
          <DateField value={dateKey} onChange={(k) => k && setDateKey(k)} offDays={cfg.offDays} />
          <p className="mt-1.5 px-1 text-xs text-slate-500 dark:text-slate-400">{formatFullDate(dateOfKey(dateKey))}</p>
        </div>

        <div>
          <span className="label">ساعت</span>
          <div className="flex gap-2">
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="field flex-1 text-center text-xl font-extrabold tracking-widest"
              dir="ltr"
            />
            <button
              onClick={() => setTime(timeInputValue(Date.now()))}
              className="btn-soft shrink-0 px-4"
              type="button"
            >
              <Clock size={16} /> اکنون
            </button>
          </div>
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
                icon: <Building2 size={16} />,
                active: "bg-brand-600 text-white shadow-md shadow-brand-600/30",
              },
              {
                value: "remote",
                label: "ریموت",
                icon: <HomeIcon size={16} />,
                active: "bg-sky-500 text-white shadow-md shadow-sky-500/30",
              },
            ]}
          />
        </div>

        <div>
          <span className="label">توضیح (اختیاری)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="مثلاً: فراموش کردم ثبت کنم، جلسه بیرون از شرکت…"
            className="field resize-none"
          />
        </div>
      </div>
    </Sheet>
  );
}
