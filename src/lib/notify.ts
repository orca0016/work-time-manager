import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const NOTIF_ID = 4242;
const native = () => Capacitor.isNativePlatform();

export async function ensureNotifPermission(): Promise<boolean> {
  if (!native()) return false;
  try {
    const cur = await LocalNotifications.checkPermissions();
    if (cur.display === "granted") return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === "granted";
  } catch {
    return false;
  }
}

export async function scheduleExitReminder(at: number) {
  if (!native()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] });
    if (at <= Date.now()) return;
    const ok = await ensureNotifPermission();
    if (!ok) return;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIF_ID,
          title: "ساعت کاری امروزت کامل شد 🎉",
          body: "اگر کارت تموم شده، ثبت خروج یادت نره.",
          schedule: { at: new Date(at), allowWhileIdle: true },
        },
      ],
    });
  } catch {
    /* ignore */
  }
}

export async function cancelExitReminder() {
  if (!native()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] });
  } catch {
    /* ignore */
  }
}
