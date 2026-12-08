import { useState } from "react";
import { FileSpreadsheet, Share2 } from "lucide-react";
import { useStore } from "../store";
import type { Filter } from "../lib/calc";
import { XLSX_MIME, buildWorkbookBytes, exportFileName } from "../lib/excel";
import { saveFile, shareFile, isNative } from "../lib/files";

export function ExportButtons({
  filter = {},
  title,
  prefix,
}: {
  filter?: Partial<Filter>;
  title?: string;
  prefix?: string;
}) {
  const { entries, cfg, toast } = useStore();
  const [busy, setBusy] = useState(false);

  const run = async (kind: "save" | "share") => {
    if (entries.length === 0) return toast("هنوز داده‌ای برای خروجی وجود ندارد", "warn");
    setBusy(true);
    try {
      const bytes = buildWorkbookBytes({ entries, cfg, filter, title });
      const name = exportFileName(prefix);
      const res = kind === "save" ? await saveFile(bytes, name, XLSX_MIME) : await shareFile(bytes, name, XLSX_MIME);
      if (res === "saved") toast(isNative() ? `فایل در پوشه Documents ذخیره شد: ${name}` : `فایل اکسل ذخیره شد: ${name}`);
      else if (res === "shared") toast("فایل برای اشتراک‌گذاری آماده شد");
    } catch (e) {
      toast("ساخت فایل اکسل ناموفق بود", "error");
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex gap-2">
      <button disabled={busy} onClick={() => run("save")} className="btn-soft flex-1">
        <FileSpreadsheet size={18} /> خروجی اکسل
      </button>
      <button disabled={busy} onClick={() => run("share")} className="btn-soft flex-1 !bg-emerald-50 !text-emerald-700 dark:!bg-emerald-500/15 dark:!text-emerald-200">
        <Share2 size={18} /> اشتراک‌گذاری
      </button>
    </div>
  );
}
