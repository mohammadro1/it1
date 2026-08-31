import { toJalaali, toGregorian, jalaaliMonthLength } from "jalaali-js";

/* ---------------- اعداد و متن فارسی ---------------- */
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function fa(v: string | number): string {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS[+d]).replace(/[٠-٩]/g, (d) => FA_DIGITS[AR_DIGITS.indexOf(d)]);
}
export function toEnDigits(v: string): string {
  return v
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

/** نرمال‌سازی برای جستجو: ی/ي ، ک/ك ، اعداد فارسی، نیم‌فاصله */
export function normalizeFa(s: string): string {
  return toEnDigits(s || "")
    .replace(/[يی]/g, "ی")
    .replace(/[كک]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/* ---------------- هش (رمزها هرگز Plain ذخیره نمی‌شوند) ---------------- */
export function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  const str = "ndeis#" + s;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
export function nowISO(): string {
  return new Date().toISOString();
}

/* ---------------- تقویم شمسی ---------------- */
export const J_MONTHS = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
export const J_WEEKDAYS = ["ش","ی","د","س","چ","پ","ج"];

function pad2(n: number): string { return String(n).padStart(2, "0"); }

/** تاریخ شمسی امروز به‌صورت YYYY-MM-DD */
export function jToday(): string {
  const j = toJalaali(new Date());
  return `${j.jy}-${pad2(j.jm)}-${pad2(j.jd)}`;
}
export function jParse(d: string): { jy: number; jm: number; jd: number } {
  const [jy, jm, jd] = d.split("-").map(Number);
  return { jy, jm, jd };
}
export function jAddDays(dateStr: string, days: number): string {
  const { jy, jm, jd } = jParse(dateStr);
  const g = toGregorian(jy, jm, jd);
  const dt = new Date(g.gy, g.gm - 1, g.gd);
  dt.setDate(dt.getDate() + days);
  const j = toJalaali(dt);
  return `${j.jy}-${pad2(j.jm)}-${pad2(j.jd)}`;
}
/** اختلاف روز: a - b */
export function jDiffDays(a: string, b: string): number {
  const ga = toGregorian(...(Object.values(jParse(a)) as [number, number, number]));
  const gb = toGregorian(...(Object.values(jParse(b)) as [number, number, number]));
  const da = new Date(ga.gy, ga.gm - 1, ga.gd).getTime();
  const db = new Date(gb.gy, gb.gm - 1, gb.gd).getTime();
  return Math.round((da - db) / 86400000);
}
/** «۲۰ مرداد ۱۴۰۴» */
export function faDate(d?: string | null): string {
  if (!d) return "—";
  const { jy, jm, jd } = jParse(d);
  return fa(`${jd} ${J_MONTHS[jm - 1]} ${jy}`);
}
/** «۱۴۰۴/۰۵/۲۰» */
export function faDateSlash(d?: string | null): string {
  if (!d) return "—";
  const { jy, jm, jd } = jParse(d);
  return fa(`${jy}/${pad2(jm)}/${pad2(jd)}`);
}
export function faTime(iso?: string | null): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  return fa(`${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`);
}
export function faDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  const j = toJalaali(dt);
  return fa(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)} — ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`);
}
export function jMonthLength(jy: number, jm: number): number {
  return jalaaliMonthLength(jy, jm);
}
/** نام روز هفته شمسی */
export function jWeekday(dateStr: string): string {
  const { jy, jm, jd } = jParse(dateStr);
  const g = toGregorian(jy, jm, jd);
  const dt = new Date(g.gy, g.gm - 1, g.gd);
  return ["یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه","شنبه"][dt.getDay()];
}
/** ساعت جاری «HH:MM» */
export function nowHM(): string {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/* ---------------- فایل / خروجی ---------------- */
export function download(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export function downloadCSV(name: string, rows: (string | number)[][]) {
  const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  download(name, csv, "text/csv;charset=utf-8");
}
export function downloadJSON(name: string, data: unknown) {
  download(name, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
}

/** خواندن عکس، کوچک‌سازی و فشرده‌سازی برای ذخیره در رکورد */
export function readImageFile(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(reader.result as string);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.62));
      };
      img.onerror = () => reject(new Error("image"));
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------------- متفرقه ---------------- */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
export function clampNum(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
export function byId<T extends { id: string }>(arr: T[], id?: string | null): T | undefined {
  return arr.find((x) => x.id === id);
}
export function personName(p?: { firstName: string; lastName: string } | null): string {
  return p ? `${p.firstName} ${p.lastName}` : "—";
}
