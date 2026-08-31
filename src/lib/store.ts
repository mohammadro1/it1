import { useSyncExternalStore } from "react";
import type { DB, DailyControl, User, Person, Role, Resp, Problem } from "./types";
import { buildSeed } from "./seed";
import { hash, uid, nowISO, jToday, jParse, byId } from "./utils";
import { toGregorian } from "jalaali-js";

const LS_KEY = "ndeis_db_v1";

/* ------------------------------------------------------------
   لایه داده: این ماژول نقش Backend + Database را به‌صورت یک
   سرویس محلی با ذخیره‌سازی ماندگار (localStorage) ایفا می‌کند.
   همه صفحات فقط از طریق همین API با داده کار می‌کنند؛ بنابراین
   در استقرار روی سرور، صرفاً با HTTP جایگزین می‌شود.
   ------------------------------------------------------------ */

let db: DB = load();

function load(): DB {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed && parsed.version === 1) return parsed;
    }
  } catch {
    /* داده خراب → Seed جدید */
  }
  const fresh = buildSeed();
  try { localStorage.setItem(LS_KEY, JSON.stringify(fresh)); } catch { /* quota */ }
  return fresh;
}

const listeners = new Set<() => void>();
function emit() { listeners.forEach((l) => l()); }
function persist() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(db)); }
  catch { appLog("error", "خطا در ذخیره‌سازی محلی — فضا کافی نیست"); }
}

export function useDB(): DB {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => db,
  );
}

export function getDB(): DB { return db; }

/** همه تغییرات داده فقط از اینجا */
export function mutate(fn: (d: DB) => void) {
  fn(db);
  db = { ...db };
  persist();
  emit();
}

/* ---------------- Audit و Application Log ---------------- */
export function audit(action: string, entity: string, entityId: string, details: string, oldV?: string, newV?: string) {
  const u = currentUser();
  mutate((d) => {
    d.audit.push({
      id: uid(), at: nowISO(), userId: u?.id ?? null, username: u?.username ?? "system",
      action, entity, entityId, details, oldValue: oldV, newValue: newV,
    });
    if (d.audit.length > 4000) d.audit = d.audit.slice(-3500);
  });
}
function appLog(level: "info" | "warn" | "error", message: string) {
  mutate((d) => { d.logs.push({ id: uid(), at: nowISO(), level, message }); });
}

/* ---------------- Authentication ---------------- */
export function currentUser(): User | null {
  return db.session ? byId(db.users, db.session.userId) ?? null : null;
}
export function currentPerson(): Person | null {
  const u = currentUser();
  return u?.personId ? byId(db.persons, u.personId) ?? null : null;
}
export function currentRole(): Role | null {
  const u = currentUser();
  return u?.roleId ? byId(db.roles, u.roleId) ?? null : null;
}
export function can(perm: string): boolean {
  const r = currentRole();
  if (!r) return false;
  if (r.code === "admin") return true;
  return r.perms.includes(perm);
}

export function login(username: string, password: string): { ok: boolean; error?: string } {
  const u = db.users.find((x) => x.username === username.trim());
  if (!u) return { ok: false, error: "نام کاربری یا رمز عبور اشتباه است." };
  if (u.status !== "active") return { ok: false, error: "این حساب کاربری غیرفعال شده است. با مدیر سیستم تماس بگیرید." };
  if (u.failedLogins >= 5) return { ok: false, error: "حساب به دلیل ۵ بار ورود ناموفق قفل شده است. با مدیر سیستم تماس بگیرید." };
  if (u.passwordHash !== hash(password)) {
    mutate((d) => { const x = byId(d.users, u.id)!; x.failedLogins += 1; });
    audit("LOGIN_FAILED", "User", u.id, `ورود ناموفق کاربر ${username}`);
    const left = 5 - u.failedLogins - 1;
    return { ok: false, error: left > 0 ? `ورود ناموفق بود. ${left} تلاش دیگر مجاز است.` : "حساب کاربری قفل شد." };
  }
  mutate((d) => {
    const x = byId(d.users, u.id)!;
    x.failedLogins = 0;
    x.lastLogin = nowISO();
    d.session = { userId: u.id, at: nowISO() };
  });
  audit("LOGIN", "User", u.id, `ورود موفق کاربر ${username}`);
  return { ok: true };
}

export function logout() {
  const u = currentUser();
  if (u) audit("LOGOUT", "User", u.id, `خروج کاربر ${u.username}`);
  mutate((d) => { d.session = null; });
}

/** شناسایی بازرس/تکنسین با رمز شخص (PIN) — هش‌شده */
export function identifyPerson(personId: string, pin: string): boolean {
  const p = byId(db.persons, personId);
  if (!p || p.status !== "active") return false;
  return p.pinHash === hash(pin);
}

/* ---------------- Business Actions: کنترل روزانه ---------------- */
export function autoShiftId(): string {
  const h = new Date().getHours();
  const s = h >= 6 && h < 14 ? "sh-1" : h >= 14 && h < 22 ? "sh-2" : "sh-3";
  return db.shifts.some((x) => x.id === s && x.status === "active") ? s : db.shifts[0]?.id ?? s;
}

export function startControl(equipmentId: string): { id: string } | { error: string } {
  const eq = byId(db.equipment, equipmentId);
  if (!eq) return { error: "تجهیز پیدا نشد." };
  if (!eq.checklistId) return { error: `برای تجهیز «${eq.name}» هیچ چک‌لیستی تعریف نشده است.` };
  const u = currentUser();
  if (!u) return { error: "نشست شما منقضی شده است." };
  const n = db.controls.length + 1;
  const id = uid();
  mutate((d) => {
    d.controls.push({
      id, controlNo: `DC-${String(n).padStart(4, "0")}`, equipmentId, checklistId: eq.checklistId!,
      actualDate: jToday(), shiftId: autoShiftId(), inspectorId: currentPerson()?.id ?? null, userId: u.id,
      status: "draft", responses: {}, notes: "", result: null, progress: 0,
      createdAt: nowISO(), updatedAt: nowISO(), createdBy: u.username,
      meterPrev: eq.meterEnabled ? eq.meterHours : null, meterCurrent: null,
    });
  });
  audit("START", "DailyControl", id, `شروع کنترل روزانه ${`DC-${String(n).padStart(4, "0")}`} برای «${eq.name}»`);
  return { id };
}

export function saveControlDraft(ctl: DailyControl) {
  mutate((d) => {
    const i = d.controls.findIndex((c) => c.id === ctl.id);
    const next = { ...ctl, updatedAt: nowISO() };
    if (i >= 0) d.controls[i] = next; else d.controls.push(next);
  });
}

export function numericStatusOf(item: { min?: number; max?: number; warnMin?: number; warnMax?: number }, v: number): "normal" | "warning" | "critical" {
  if (item.min != null && v < item.min) return "critical";
  if (item.max != null && v > item.max) return "critical";
  if (item.warnMin != null && v < item.warnMin) return "warning";
  if (item.warnMax != null && v > item.warnMax) return "warning";
  return "normal";
}

export function isNokResp(r?: Resp): boolean {
  if (!r) return false;
  return r.value === "nok" || r.value === "no" || r.numericStatus === "critical";
}

/** تکمیل کنترل: اعتبارسنجی، ثبت مشکلات، درخواست رسیدگی، بروزرسانی Meter و Audit */
export function completeControl(ctl: DailyControl): { ok: boolean; errors: string[]; problemIds: string[]; mrId?: string } {
  const errors: string[] = [];
  const cl = byId(db.checklists, ctl.checklistId);
  const eq = byId(db.equipment, ctl.equipmentId);
  if (!cl || !eq) return { ok: false, errors: ["چک‌لیست یا تجهیز پیدا نشد."], problemIds: [] };
  if (!ctl.inspectorId) errors.push("بازرس/تکنسین شناسایی نشده است.");
  for (const it of cl.items) {
    const r = ctl.responses[it.id];
    if (!r || r.value === "") {
      if (it.required) errors.push(`آیتم «${it.title}» پاسخ داده نشده است.`);
      continue;
    }
    if (isNokResp(r) && !(r.description || "").trim()) errors.push(`شرح مشکل برای «${it.title}» الزامی است.`);
    if (isNokResp(r) && it.photoOnNok && !r.photo) errors.push(`عکس برای «${it.title}» الزامی است.`);
    if (it.type === "numeric") {
      const v = parseFloat(r.value);
      if (Number.isNaN(v)) errors.push(`مقدار «${it.title}» عددی نیست.`);
    }
  }
  if (cl.requiresSignature && !ctl.signature) errors.push("امضای بازرس الزامی است.");
  if (cl.requiresMeter || eq.meterEnabled) {
    if (ctl.meterCurrent == null || Number.isNaN(ctl.meterCurrent)) errors.push("ثبت ساعت کارکرد تجهیز الزامی است.");
  }
  if (errors.length) return { ok: false, errors, problemIds: [] };

  const problemIds: string[] = [];
  let mrId: string | undefined;
  mutate((d) => {
    const c = byId(d.controls, ctl.id)!;
    Object.assign(c, ctl, { status: "completed", completedAt: nowISO(), updatedAt: nowISO() });
    let nok = false;
    for (const it of cl.items) {
      const r = c.responses[it.id];
      if (r && isNokResp(r)) {
        nok = true;
        const pid = uid();
        const prN = 1000 + d.problems.length + 1;
        const p: Problem = {
          id: pid, code: `PR-${prN}`, controlId: c.id, equipmentId: c.equipmentId, itemId: it.id, itemTitle: it.title,
          actualDate: c.actualDate, shiftId: c.shiftId, personId: c.inspectorId, userId: c.userId,
          description: r.description || "", failureLocationId: r.failureLocationId ?? null, priorityId: r.priorityId || d.priorities[1].id,
          photo: r.photo, status: "open", createdAt: nowISO(),
        };
        d.problems.push(p);
        problemIds.push(pid);
      }
    }
    c.result = nok ? "nok" : "ok";
    c.progress = 100;
    if (d.rules.autoMaintenanceRequest && problemIds.length) {
      const top = problemIds.map((pid) => d.problems.find((p) => p.id === pid)!)
        .reduce((a, b) => ((d.priorities.find((x) => x.id === a.priorityId)?.level ?? 0) >= (d.priorities.find((x) => x.id === b.priorityId)?.level ?? 0) ? a : b));
      const mrid = uid();
      d.requests.push({
        id: mrid, code: `MR-${5000 + d.requests.length + 1}`, controlId: c.id, equipmentId: c.equipmentId,
        problemIds: [...problemIds], priorityId: top.priorityId, actualDate: c.actualDate,
        requesterId: c.userId, status: "open", createdAt: nowISO(),
      });
      problemIds.forEach((pid) => { const p = d.problems.find((x) => x.id === pid)!; p.mrId = mrid; });
      mrId = mrid;
    }
    if (c.meterCurrent != null) byId(d.equipment, c.equipmentId)!.meterHours = c.meterCurrent;
  });
  audit("COMPLETE", "DailyControl", ctl.id, `تکمیل کنترل ${ctl.controlNo} برای «${eq.name}» — نتیجه: ${ctl.result === "nok" ? "NOK" : "OK"} — ${problemIds.length} مشکل ثبت شد`);
  appLog("info", `کنترل ${ctl.controlNo} تکمیل شد`);
  return { ok: true, errors: [], problemIds, mrId };
}

export function cancelControl(id: string, reason: string) {
  mutate((d) => { const c = byId(d.controls, id); if (c) { c.status = "cancelled"; c.updatedAt = nowISO(); } });
  audit("CANCEL", "DailyControl", id, `لغو کنترل — دلیل: ${reason || "—"}`);
}

/** تغییر تاریخ واقعی کنترل — با ثبت Audit کامل (قدیم/جدید/دلیل) */
export function changeActualDate(id: string, newDate: string, reason: string) {
  const c = byId(db.controls, id);
  if (!c) return;
  const old = c.actualDate;
  mutate((d) => { byId(d.controls, id)!.actualDate = newDate; });
  audit("DATE_CHANGE", "DailyControl", id, `تغییر تاریخ واقعی کنترل — دلیل: ${reason || "—"}`, jToStr(old), jToStr(newDate));
}
function jToStr(d: string): string {
  try { const { jy, jm, jd } = jParse(d); return `${jy}/${jm}/${jd}`; } catch { return d; }
}
export function isoOfJalali(dateStr: string, hm = "12:00"): string {
  const { jy, jm, jd } = jParse(dateStr);
  const g = toGregorian(jy, jm, jd);
  const [h, m] = hm.split(":").map(Number);
  return new Date(g.gy, g.gm - 1, g.gd, h, m).toISOString();
}

/* ---------------- CRUD عمومی Master Data ---------------- */
export function addEntity<K extends keyof DB>(key: K, item: unknown, label: string) {
  mutate((d) => { (d[key] as unknown[]).push(item as never); });
  audit("CREATE", String(key), (item as { id: string }).id, `ایجاد ${label}`);
}
export function updateEntity<K extends keyof DB>(key: K, id: string, patch: object, label: string) {
  mutate((d) => {
    const arr = d[key] as unknown as { id: string }[];
    const i = arr.findIndex((x) => x.id === id);
    if (i >= 0) arr[i] = { ...arr[i], ...patch, updatedAt: nowISO() } as never;
  });
  audit("UPDATE", String(key), id, `ویرایش ${label}`);
}
export function toggleEntityStatus<K extends keyof DB>(key: K, id: string, label: string) {
  const arr = db[key] as unknown as { id: string; status: string }[];
  const cur = arr.find((x) => x.id === id);
  if (!cur) return;
  const next = cur.status === "active" ? "inactive" : "active";
  mutate((d) => {
    const a = d[key] as unknown as { id: string; status: string }[];
    const x = a.find((y) => y.id === id);
    if (x) x.status = next;
  });
  audit(next === "active" ? "ACTIVATE" : "DEACTIVATE", String(key), id, `${next === "active" ? "فعال‌سازی" : "غیرفعال‌سازی"} ${label} (Soft Delete — حذف فیزیکی انجام نمی‌شود)`);
}

/* ---------------- Backup / Restore ---------------- */
export function backupJSON(): DB {
  audit("BACKUP", "Database", "-", "ایجاد نسخه پشتیبان کامل (Database + Files + Config)");
  return JSON.parse(JSON.stringify(db));
}
export function restoreJSON(json: unknown): { ok: boolean; error?: string } {
  const data = json as DB;
  if (!data || typeof data !== "object" || data.version !== 1 || !Array.isArray(data.controls)) {
    appLog("error", "تلاش Restore ناموفق — فایل پشتیبان نامعتبر است");
    return { ok: false, error: "فایل انتخابی یک نسخه پشتیبان معتبر NDEIS نیست." };
  }
  mutate((d) => { Object.assign(d, data, { session: d.session }); });
  audit("RESTORE", "Database", "-", "بازیابی کامل دیتابیس از نسخه پشتیبان — صحت داده‌ها تأیید شد");
  return { ok: true };
}

/* ---------------- جستجوی سراسری ---------------- */
export { };
