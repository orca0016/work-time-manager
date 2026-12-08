import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export const isNative = () => Capacitor.isNativePlatform();

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export type FileResult = "saved" | "shared" | "cancelled";

/** ذخیره فایل: در وب دانلود، در اپ اندروید ذخیره در Documents (و در صورت خطا اشتراک‌گذاری) */
export async function saveFile(buf: ArrayBuffer | string, filename: string, mime: string): Promise<FileResult> {
  if (isNative()) {
    try {
      const data = typeof buf === "string" ? btoa(unescape(encodeURIComponent(buf))) : toBase64(buf);
      await Filesystem.writeFile({
        path: filename,
        data,
        directory: Directory.Documents,
        recursive: true,
      });
      return "saved";
    } catch {
      return shareFile(buf, filename, mime);
    }
  }
  const blob = new Blob([buf], { type: mime });
  downloadBlob(blob, filename);
  return "saved";
}

export async function shareFile(buf: ArrayBuffer | string, filename: string, mime: string): Promise<FileResult> {
  if (isNative()) {
    try {
      const data = typeof buf === "string" ? btoa(unescape(encodeURIComponent(buf))) : toBase64(buf);
      const res = await Filesystem.writeFile({
        path: filename,
        data,
        directory: Directory.Cache,
      });
      await Share.share({
        title: filename,
        text: "گزارش ساعت کاری",
        url: res.uri,
        dialogTitle: "اشتراک‌گذاری گزارش",
      });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  const blob = new Blob([buf], { type: mime });
  const file = new File([blob], filename, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  downloadBlob(blob, filename);
  return "saved";
}
