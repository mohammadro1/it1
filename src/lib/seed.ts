import type { DB, DailyControl, Problem, MaintRequest, Resp, AuditEntry } from "./types";
import { hash, jAddDays, jToday, jParse } from "./utils";
import { toGregorian } from "jalaali-js";

/* مولد اعداد تصادفی قطعی — تا Seed پایدار باشد */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dtAt(dateStr: string, hm: string): string {
  const { jy, jm, jd } = jParse(dateStr);
  const g = toGregorian(jy, jm, jd);
  const [h, m] = hm.split(":").map(Number);
  return new Date(g.gy, g.gm - 1, g.gd, h, m, 12).toISOString();
}

const NOW = new Date().toISOString();

export function buildSeed(): DB {
  const r = rng(14040520);
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];

  /* ---------- ساختار سازمانی ---------- */
  const units = [
    { id: "un-1", code: "U-01", name: "تولید", manager: "مهندس صارمی" },
    { id: "un-2", code: "U-02", name: "تعمیرات و نگهداری", manager: "رضا محمدی" },
    { id: "un-3", code: "U-03", name: "برق", manager: "مهندس کیانی" },
    { id: "un-4", code: "U-04", name: "مکانیک", manager: "مهندس عزیزی" },
    { id: "un-5", code: "U-05", name: "کنترل کیفیت", manager: "مهندس فرهمند" },
    { id: "un-6", code: "U-06", name: "تأسیسات", manager: "کاظم حیدری" },
  ].map((u, i) => ({ ...u, description: "", parentId: null, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system" }));

  const shifts = [
    { id: "sh-1", code: "S1", name: "شیفت ۱", start: "06:00", end: "14:00" },
    { id: "sh-2", code: "S2", name: "شیفت ۲", start: "14:00", end: "22:00" },
    { id: "sh-3", code: "S3", name: "شیفت ۳", start: "22:00", end: "06:00" },
  ].map((s, i) => ({ ...s, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system" }));

  const workGroups = [
    { id: "wg-1", code: "WG-MEC", name: "مکانیک" },
    { id: "wg-2", code: "WG-ELE", name: "برق" },
    { id: "wg-3", code: "WG-UTL", name: "تأسیسات" },
    { id: "wg-4", code: "WG-CTL", name: "کنترل و ابزاردقیق" },
    { id: "wg-5", code: "WG-OPR", name: "اپراتور" },
  ].map((w, i) => ({ ...w, description: "", status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system" }));

  const equipGroups = [
    { id: "eg-1", code: "G-PRS", name: "پرس", icon: "press" },
    { id: "eg-2", code: "G-RBT", name: "ربات", icon: "robot" },
    { id: "eg-3", code: "G-CMP", name: "کمپرسور", icon: "compressor" },
    { id: "eg-4", code: "G-FLT", name: "لیفتراک", icon: "forklift" },
    { id: "eg-5", code: "G-UTL", name: "موتورخانه", icon: "boiler" },
  ].map((g, i) => ({ ...g, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system" }));

  const equipTypes = [
    { id: "et-1", code: "T-HPR", name: "پرس هیدرولیک", description: "پرس‌های هیدرولیکی خط تولید" },
    { id: "et-2", code: "T-ROB", name: "ربات صنعتی", description: "ربات‌های شش‌محوره" },
    { id: "et-3", code: "T-CMP", name: "کمپرسور هوا", description: "کمپرسور هوای فشرده" },
    { id: "et-4", code: "T-FLT", name: "لیفتراک", description: "لیفتراک‌های انبار و سالن" },
    { id: "et-5", code: "T-UTL", name: "تأسیسات مرکزی", description: "بویلر و تجهیزات موتورخانه" },
  ].map((t, i) => ({ ...t, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system" }));

  const failureLocations = ["موتور", "پمپ هیدرولیک", "تابلو برق", "سیستم هیدرولیک", "شیر برقی", "جک", "سنسور", "گریپر", "مخزن", "گیربکس"].map((n, i) => ({
    id: `fl-${i + 1}`, code: `FL-${String(i + 1).padStart(2, "0")}`, name: n, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system",
  }));

  const priorities = [
    { id: "pr-1", code: "P1", name: "کم", level: 1 as const },
    { id: "pr-2", code: "P2", name: "متوسط", level: 2 as const },
    { id: "pr-3", code: "P3", name: "زیاد", level: 3 as const },
    { id: "pr-4", code: "P4", name: "بحرانی", level: 4 as const },
  ].map((p, i) => ({ ...p, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system" }));

  /* ---------- اشخاص ---------- */
  const personsData = [
    { id: "pe-1", firstName: "رضا", lastName: "محمدی", personnelCode: "1001", position: "سرپرست تعمیرات", specialty: "مکانیک", unitId: "un-2", shiftId: "sh-1", workGroupIds: ["wg-1"] },
    { id: "pe-2", firstName: "حسین", lastName: "کریمی", personnelCode: "1002", position: "بازرس فنی", specialty: "مکانیک", unitId: "un-2", shiftId: "sh-1", workGroupIds: ["wg-1", "wg-2"] },
    { id: "pe-3", firstName: "مهدی", lastName: "احمدی", personnelCode: "1003", position: "تکنسین مکانیک", specialty: "هیدرولیک", unitId: "un-4", shiftId: "sh-2", workGroupIds: ["wg-1"] },
    { id: "pe-4", firstName: "علی", lastName: "رضایی", personnelCode: "1004", position: "تکنسین برق", specialty: "برق صنعتی", unitId: "un-3", shiftId: "sh-2", workGroupIds: ["wg-2"] },
    { id: "pe-5", firstName: "سعید", lastName: "موسوی", personnelCode: "1005", position: "اپراتور پرس", specialty: "خط پرس", unitId: "un-1", shiftId: "sh-1", workGroupIds: ["wg-5"] },
    { id: "pe-6", firstName: "کاظم", lastName: "حیدری", personnelCode: "1006", position: "تکنسین تأسیسات", specialty: "تأسیسات", unitId: "un-6", shiftId: "sh-3", workGroupIds: ["wg-3"] },
    { id: "pe-7", firstName: "مجید", lastName: "نادری", personnelCode: "1007", position: "بازرس فنی", specialty: "رباتیک", unitId: "un-2", shiftId: "sh-2", workGroupIds: ["wg-4"] },
    { id: "pe-8", firstName: "امیر", lastName: "تهرانی", personnelCode: "1008", position: "تکنسین هیدرولیک", specialty: "هیدرولیک", unitId: "un-4", shiftId: "sh-3", workGroupIds: ["wg-1"] },
    { id: "pe-9", firstName: "بهرام", lastName: "صالحی", personnelCode: "1009", position: "اپراتور لیفتراک", specialty: "حمل‌ونقل", unitId: "un-1", shiftId: "sh-1", workGroupIds: ["wg-5"] },
    { id: "pe-10", firstName: "فرهاد", lastName: "قاسمی", personnelCode: "1010", position: "سرپرست شیفت", specialty: "تولید", unitId: "un-1", shiftId: "sh-3", workGroupIds: ["wg-5"] },
  ];
  const persons = personsData.map((p) => ({
    ...p, code: `P-${p.personnelCode}`, mobile: "0913" + String(1000000 + Math.floor(r() * 8999999)).slice(0, 7),
    email: "", skills: p.specialty, notes: "", pinHash: hash("1234"), status: "active" as const, createdAt: NOW, createdBy: "system",
  }));

  /* ---------- نقش‌ها و کاربران ---------- */
  const ALL = ["dashboard.view","control.create","control.complete","equipment.view","equipment.manage","checklist.manage","master.manage","people.manage","reports.view","reports.export","problems.manage","audit.view","backup.manage"];
  const roles = [
    { id: "rl-1", code: "admin", name: "مدیر سیستم", description: "دسترسی کامل به همه ماژول‌ها", perms: [...ALL] },
    { id: "rl-2", code: "supervisor", name: "سرپرست", description: "مشاهده، کنترل، رسیدگی به مشکلات و گزارش‌ها", perms: ["dashboard.view","control.create","control.complete","equipment.view","reports.view","reports.export","problems.manage"] },
    { id: "rl-3", code: "inspector", name: "بازرس / تکنسین", description: "ثبت کنترل روزانه و مشکلات", perms: ["dashboard.view","control.create","control.complete","equipment.view","reports.view","problems.manage"] },
    { id: "rl-4", code: "viewer", name: "مشاهده‌کننده", description: "فقط مشاهده داشبورد و گزارش‌ها", perms: ["dashboard.view","equipment.view","reports.view"] },
  ];

  const mkUser = (id: string, username: string, pass: string, personId: string | null, roleId: string) => ({
    id, username, passwordHash: hash(pass), personId, roleId, status: "active" as const,
    lastLogin: null as string | null, failedLogins: 0, passwordChangedAt: NOW, createdAt: NOW,
  });
  const users = [
    mkUser("us-1", "admin", "admin123", "pe-1", "rl-1"),
    mkUser("us-2", "supervisor", "1234", "pe-1", "rl-2"),
    mkUser("us-3", "inspector", "1234", "pe-2", "rl-3"),
    mkUser("us-4", "viewer", "1234", null, "rl-4"),
  ];

  /* ---------- دسته‌بندی چک‌لیست ---------- */
  const categories = ["مکانیک","برق","هیدرولیک","پنوماتیک","ایمنی","روغن‌کاری","ظاهری","عملکردی"].map((n, i) => ({
    id: `cat-${i + 1}`, code: `C-${String(i + 1).padStart(2, "0")}`, name: n, status: "active" as const, sortOrder: i, createdAt: NOW, createdBy: "system",
  }));
  const catId = (n: string) => categories.find((c) => c.name === n)!.id;

  /* ---------- چک‌لیست‌ها ---------- */
  let itemN = 0;
  const item = (title: string, category: string, type: RespT, extra: Partial<{ unit: string; min: number; max: number; warnMin: number; warnMax: number; photoOnNok: boolean; required: boolean }> = {}) => ({
    id: `it-${++itemN}`, title, categoryId: catId(category), type, required: extra.required ?? true, sortOrder: itemN,
    unit: extra.unit, min: extra.min, max: extra.max, warnMin: extra.warnMin, warnMax: extra.warnMax, photoOnNok: extra.photoOnNok ?? false,
  });
  type RespT = "oknok" | "yesno" | "numeric" | "text";

  const checklists = [
    {
      id: "cl-prs", code: "CL-PRS", name: "کنترل روزانه پرس‌ها", description: "چک‌لیست استاندارد پرس‌های هیدرولیک خط تولید",
      status: "active" as const, requiresSignature: true, requiresMeter: false, createdAt: NOW, createdBy: "system", updatedAt: NOW,
      items: [
        item("سطح روغن هیدرولیک در محدوده مجاز است", "هیدرولیک", "numeric", { unit: "%", min: 40, max: 95, warnMin: 55, warnMax: 85 }),
        item("فشار سیستم هیدرولیک در محدوده کاری است", "هیدرولیک", "numeric", { unit: "bar", min: 90, max: 135, warnMin: 100, warnMax: 120 }),
        item("نشتی روغن از اتصالات و شیلنگ‌ها وجود ندارد", "هیدرولیک", "oknok", { photoOnNok: true }),
        item("عملکرد ترمز و کلاچ پرس صحیح است", "مکانیک", "oknok", { photoOnNok: true }),
        item("سنسورها و پرده‌های ایمنی سالم عمل می‌کنند", "ایمنی", "oknok", { photoOnNok: true }),
        item("صدای غیرعادی یا لرزش شدید وجود ندارد", "مکانیک", "oknok"),
        item("نظافت و نظم اطراف پرس رعایت شده است", "ظاهری", "oknok", { required: false }),
      ],
    },
    {
      id: "cl-rbt", code: "CL-RBT", name: "کنترل روزانه ربات‌ها", description: "ربات‌های شش‌محوره سلول‌های تولید",
      status: "active" as const, requiresSignature: false, requiresMeter: false, createdAt: NOW, createdBy: "system", updatedAt: NOW,
      items: [
        item("دمای درایوهای ربات در محدوده مجاز است", "برق", "numeric", { unit: "°C", min: 10, max: 85, warnMin: 20, warnMax: 65 }),
        item("کابل‌ها و اتصالات ربات سالم هستند", "برق", "oknok"),
        item("عملکرد گریپر و ابزار انتهایی صحیح است", "مکانیک", "oknok", { photoOnNok: true }),
        item("مفاصل و محورهای حرکتی روغن‌کاری شده‌اند", "روغن‌کاری", "oknok", { required: false }),
        item("چراغ‌ها و اینترلاک‌های ایمنی سلول فعال‌اند", "ایمنی", "oknok", { photoOnNok: true }),
        item("هیچ خطایی روی کنترلر ربات ثبت نشده است", "برق", "oknok"),
      ],
    },
    {
      id: "cl-cmp", code: "CL-CMP", name: "کنترل روزانه کمپرسورها", description: "کمپرسورهای هوای فشرده — دارای ساعت کارکرد",
      status: "active" as const, requiresSignature: false, requiresMeter: true, createdAt: NOW, createdBy: "system", updatedAt: NOW,
      items: [
        item("فشار خروجی کمپرسور در محدوده کاری است", "پنوماتیک", "numeric", { unit: "bar", min: 5.5, max: 9, warnMin: 6.5, warnMax: 8 }),
        item("دمای روغن کمپرسور مجاز است", "مکانیک", "numeric", { unit: "°C", min: 40, max: 105, warnMin: 55, warnMax: 90 }),
        item("نشتی هوای فشرده از اتصالات وجود ندارد", "پنوماتیک", "oknok"),
        item("سطح روغن در محدوده مجاز است", "روغن‌کاری", "oknok"),
        item("آب مخزن و تله‌ها تخلیه شده است", "مکانیک", "oknok", { required: false }),
        item("لرزش یا صدای غیرعادی وجود ندارد", "مکانیک", "oknok"),
      ],
    },
    {
      id: "cl-flt", code: "CL-FLT", name: "کنترل روزانه لیفتراک‌ها", description: "لیفتراک‌های سپاهان — دارای ساعت کارکرد",
      status: "active" as const, requiresSignature: false, requiresMeter: true, createdAt: NOW, createdBy: "system", updatedAt: NOW,
      items: [
        item("دمای موتور در محدوده مجاز است", "مکانیک", "numeric", { unit: "°C", min: 50, max: 115, warnMin: 65, warnMax: 100 }),
        item("ترمز و فرمان به‌درستی عمل می‌کنند", "مکانیک", "oknok", { photoOnNok: true }),
        item("شاخک‌ها و دکل سالم و بدون ترک هستند", "مکانیک", "oknok", { photoOnNok: true }),
        item("نشتی روغن هیدرولیک وجود ندارد", "هیدرولیک", "oknok"),
        item("بوق، چراغ‌ها و علائم هشدار سالم هستند", "برق", "oknok"),
        item("لاستیک‌ها و بدنه وضعیت سالم دارند", "ظاهری", "oknok", { required: false }),
      ],
    },
    {
      id: "cl-utl", code: "CL-UTL", name: "کنترل روزانه موتورخانه", description: "بویلر و تجهیزات مرکزی موتورخانه",
      status: "active" as const, requiresSignature: false, requiresMeter: false, createdAt: NOW, createdBy: "system", updatedAt: NOW,
      items: [
        item("دمای بویلر در محدوده کاری است", "مکانیک", "numeric", { unit: "°C", min: 40, max: 120, warnMin: 60, warnMax: 105 }),
        item("پمپ‌های سیرکولاتور به‌درستی عمل می‌کنند", "مکانیک", "oknok"),
        item("مشعل و شعله وضعیت عادی دارند", "مکانیک", "oknok", { photoOnNok: true }),
        item("نشتی آب یا بخار وجود ندارد", "هیدرولیک", "oknok"),
        item("فشار مخزن انبساط مجاز است", "پنوماتیک", "numeric", { unit: "bar", min: 0.8, max: 3, warnMin: 1.2, warnMax: 2.5 }),
      ],
    },
  ];

  /* ---------- تجهیزات NIPCO ---------- */
  let eqN = 100;
  const eq = (name: string, groupId: string, typeId: string, unitId: string, manufacturer: string, model: string, capacity: string, criticality: "low" | "medium" | "high" | "critical", checklistId: string, meterEnabled = false, meterHours = 0, location = "سالن اصلی") => {
    eqN++;
    return {
      id: `eq-${eqN}`, code: `EQ-${eqN}`, name, serialNumber: `SN-${eqN}${Math.floor(r() * 900 + 100)}`, assetNumber: `A-${eqN}`,
      manufacturer, model, capacity, unitId, location, groupId, typeId, criticality, status: "active" as const,
      installDate: "1400/0" + (1 + Math.floor(r() * 6)) + "/15", barcode: `NIPCO-EQ-${eqN}`,
      meterEnabled, meterUnit: "ساعت", meterHours, checklistId, description: "", createdAt: NOW, createdBy: "system",
    };
  };
  const equipment = [
    eq("پرس 1000 تن", "eg-1", "et-1", "un-1", "Schuler", "P-1000H", "1000 تن", "high", "cl-prs"),
    eq("پرس 1200 تن", "eg-1", "et-1", "un-1", "Schuler", "P-1200H", "1200 تن", "high", "cl-prs"),
    eq("پرس 1500 تن", "eg-1", "et-1", "un-1", "Siempelkamp", "P-1500H", "1500 تن", "critical", "cl-prs"),
    eq("پرس 2000 تن", "eg-1", "et-1", "un-1", "Siempelkamp", "P-2000H", "2000 تن", "critical", "cl-prs"),
    eq("پرس 1200 عابدی", "eg-1", "et-1", "un-1", "عابدی", "AB-1200", "1200 تن", "high", "cl-prs"),
    ...[1, 2, 3, 4, 5, 6, 7].map((i) => eq(`ربات ${faNum(i)}`, "eg-2", "et-2", "un-1", i % 2 ? "KUKA" : "FANUC", `R6-${i}00`, "۶ محوره", "high", "cl-rbt", false, 0, "سلول رباتیک")),
    eq("موتورخانه مرکزی", "eg-5", "et-5", "un-6", "لازم", "B-2400", "2400 کیلوکالری", "high", "cl-utl", false, 0, "موتورخانه"),
    ...[1, 2, 3, 4].map((i) => eq(`کمپرسور ${faNum(i)}`, "eg-3", "et-3", "un-6", "Atlas Copco", `GA-${i}5`, "هوای فشرده", i === 1 ? "critical" : "medium", "cl-cmp", true, 5000 + i * 900, "ایستگاه هوا")),
    ...[1, 2, 3, 4, 5].map((i) => eq(`لیفتراک سپاهان ${faNum(i)}`, "eg-4", "et-4", "un-1", "سپاهان", `SPK-${i}5`, `${(i % 3) + 2} تن`, "medium", "cl-flt", true, 1200 + i * 450, "انبار")),
  ];
  function faNum(n: number): string {
    return String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
  }

  /* ---------- کنترل‌های روزانه ۱۰ روز اخیر ---------- */
  const nokDesc = [
    "نشتی روغن از اتصال شیلنگ هیدرولیک مشاهده شد",
    "صدای غیرعادی از یاتاقان محور اصلی شنیده می‌شود",
    "افت فشار نسبی در مدار — نیاز به بررسی پمپ",
    "سنسور ایمنی در برخی سیکل‌ها عمل نمی‌کند",
    "لرزش غیرعادی در دور کاری بالا",
    "خطای موقت روی کنترلر ثبت شده است",
    "نشتی هوای فشرده از اتصال کوپلینگ",
    "ساییدگی شاخک در ناحیه پاشنه مشاهده شد",
    "ترشح روغن از زیر پوسته گیربکس",
  ];
  const inspectors = persons.filter((p) => ["بازرس فنی", "تکنسین مکانیک", "تکنسین برق", "تکنسین تأسیسات", "تکنسین هیدرولیک", "اپراتور لیفتراک"].includes(p.position));
  const today = jToday();
  const controls: DailyControl[] = [];
  const problems: Problem[] = [];
  const requests: MaintRequest[] = [];
  let ctlN = 0, prN = 1000, mrN = 5000;

  for (let k = 9; k >= 0; k--) {
    const date = jAddDays(today, -k);
    const count = k === 0 ? 4 : 5 + Math.floor(r() * 4);
    for (let c = 0; c < count; c++) {
      const equip = equipment[Math.floor(r() * equipment.length)];
      const cl = checklists.find((x) => x.id === equip.checklistId)!;
      const shift = shifts[Math.floor(r() * (k === 0 ? 2 : 3))];
      const inspector = pick(inspectors);
      const hasNok = r() < 0.3;
      const nokItemId = hasNok ? cl.items[Math.floor(r() * cl.items.length)].id : null;
      const responses: Record<string, Resp> = {};
      let isNok = false;
      for (const it of cl.items) {
        if (it.id === nokItemId) {
          isNok = true;
          const priorityId = pick(priorities).id;
          const fl = pick(failureLocations).id;
          const desc = pick(nokDesc);
          responses[it.id] = { value: it.type === "numeric" ? String(it.max! + 3) : "nok", description: desc, failureLocationId: fl, priorityId, answeredAt: dtAt(date, shift.start) };
          const pid = `pb-${++prN}`;
          problems.push({
            id: pid, code: `PR-${prN}`, controlId: "", equipmentId: equip.id, itemId: it.id, itemTitle: it.title,
            actualDate: date, shiftId: shift.id, personId: inspector.id, userId: "us-3", description: desc,
            failureLocationId: fl, priorityId, status: k > 5 ? "resolved" : k > 2 ? "inprogress" : "open",
            createdAt: dtAt(date, shift.start), resolvedAt: k > 5 ? dtAt(jAddDays(date, 1), "10:30") : null,
          });
          continue;
        }
        if (it.type === "numeric") {
          const span = (it.warnMax ?? it.max!) - (it.warnMin ?? it.min!);
          const v = (it.warnMin ?? it.min!) + r() * span * 0.9;
          responses[it.id] = { value: String(Math.round(v * 10) / 10), numericStatus: "normal", answeredAt: dtAt(date, shift.start) };
        } else if (it.type === "oknok") {
          responses[it.id] = { value: "ok", answeredAt: dtAt(date, shift.start) };
        } else {
          responses[it.id] = { value: "yes", answeredAt: dtAt(date, shift.start) };
        }
      }
      const meterPrev = equip.meterEnabled ? equip.meterHours - (9 - k + 1) * (equip.groupId === "eg-4" ? 9 : 4) - Math.floor(r() * 4) : null;
      ctlN++;
      const ctl: DailyControl = {
        id: `dc-${ctlN}`, controlNo: `DC-${String(ctlN).padStart(4, "0")}`, equipmentId: equip.id, checklistId: cl.id,
        actualDate: date, shiftId: shift.id, inspectorId: inspector.id, userId: "us-3", status: "completed",
        responses, notes: "", meterPrev, meterCurrent: meterPrev == null ? null : meterPrev + (equip.groupId === "eg-4" ? 7 + Math.floor(r() * 6) : 3 + Math.floor(r() * 4)),
        result: isNok ? "nok" : "ok", progress: 100,
        createdAt: dtAt(date, shift.start), updatedAt: dtAt(date, shift.end), completedAt: dtAt(date, shift.end), createdBy: "inspector",
      };
      controls.push(ctl);
      if (isNok && nokItemId) {
        const p = problems.find((x) => x.controlId === "" && x.itemId === nokItemId && x.actualDate === date && x.equipmentId === equip.id);
        if (p) {
          p.controlId = ctl.id;
          if (priorities.find((x) => x.id === p.priorityId)!.level >= 3) {
            const mrid = `mr-${++mrN}`;
            requests.push({ id: mrid, code: `MR-${mrN}`, controlId: ctl.id, equipmentId: equip.id, problemIds: [p.id], priorityId: p.priorityId, actualDate: date, requesterId: "us-3", status: k > 4 ? "closed" : "open", createdAt: dtAt(date, shift.end) });
            p.mrId = mrid;
          }
        }
      }
    }
  }

  /* یک کنترل «در حال انجام» برای امروز + یک پیش‌نویس */
  const eqInProgress = equipment[2]; // پرس 1500 تن
  const clIn = checklists[0];
  const partial: Record<string, Resp> = {};
  clIn.items.slice(0, 3).forEach((it) => {
    partial[it.id] = it.type === "numeric"
      ? { value: String(Math.round(((it.warnMin ?? 0) + ((it.warnMax ?? 10) - (it.warnMin ?? 0)) * 0.5) * 10) / 10), numericStatus: "normal", answeredAt: NOW }
      : { value: "ok", answeredAt: NOW };
  });
  ctlN++;
  controls.push({
    id: `dc-${ctlN}`, controlNo: `DC-${String(ctlN).padStart(4, "0")}`, equipmentId: eqInProgress.id, checklistId: clIn.id,
    actualDate: today, shiftId: "sh-1", inspectorId: "pe-2", userId: "us-3", status: "inprogress", responses: partial,
    notes: "", result: null, progress: Math.round((3 / clIn.items.length) * 100), createdAt: NOW, updatedAt: NOW, createdBy: "inspector",
  });
  ctlN++;
  controls.push({
    id: `dc-${ctlN}`, controlNo: `DC-${String(ctlN).padStart(4, "0")}`, equipmentId: equipment[12].id, checklistId: equipment[12].checklistId!,
    actualDate: today, shiftId: "sh-1", inspectorId: null, userId: "us-3", status: "draft", responses: {}, notes: "",
    result: null, progress: 0, createdAt: NOW, updatedAt: NOW, createdBy: "inspector",
  });

  const audit: AuditEntry[] = [
    { id: "au-1", at: NOW, userId: null, username: "system", action: "SEED", entity: "Database", entityId: "-", details: "ایجاد داده‌های اولیه سامانه NDEIS" },
    { id: "au-2", at: NOW, userId: "us-1", username: "admin", action: "CREATE", entity: "Equipment", entityId: "eq-103", details: "ایجاد تجهیز «پرس 1500 تن»" },
    { id: "au-3", at: NOW, userId: "us-1", username: "admin", action: "CREATE", entity: "Checklist", entityId: "cl-prs", details: "ایجاد چک‌لیست «کنترل روزانه پرس‌ها»" },
  ];

  return {
    version: 1, seededAt: NOW, company: { name: "NIPCO", site: "سایت مرکزی — اصفهان" },
    units, shifts, workGroups, equipGroups, equipTypes, failureLocations, priorities,
    persons, roles, users, equipment, categories, checklists, controls, problems, requests,
    audit, logs: [{ id: "lg-1", at: NOW, level: "info", message: "سامانه NDEIS راه‌اندازی شد" }],
    session: null, rules: { autoMaintenanceRequest: true }, dashboardPrefs: {},
  };
}
