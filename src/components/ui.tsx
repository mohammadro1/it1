import React, { useEffect, useRef, useState } from "react";
import { toGregorian as toGreg } from "jalaali-js";
import { Icon } from "./icons";
import { cx, fa, faDateSlash, J_MONTHS, J_WEEKDAYS, jMonthLength, jParse, jToday, nowISO, readImageFile, toEnDigits } from "../lib/utils";
import { STATUS_FA, CRIT_FA } from "../lib/types";

/* ---------------- Toast ---------------- */
type ToastItem = { id: number; msg: string; type: "ok" | "err" | "info" | "warn" };
let toastListeners: ((t: ToastItem) => void)[] = [];
let toastN = 0;
export function toast(msg: string, type: ToastItem["type"] = "info") {
  toastListeners.forEach((l) => l({ id: ++toastN, msg, type }));
}
export function Toasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const l = (t: ToastItem) => {
      setItems((p) => [...p, t]);
      setTimeout(() => setItems((p) => p.filter((x) => x.id !== t.id)), 4200);
    };
    toastListeners.push(l);
    return () => { toastListeners = toastListeners.filter((x) => x !== l); };
  }, []);
  const tone = { ok: "border-ok-500 text-ok-700", err: "border-nok-500 text-nok-700", warn: "border-warn-500 text-warn-600", info: "border-steel-500 text-steel-600" };
  const ic = { ok: "check", err: "alert", warn: "alert", info: "info" };
  return (
    <div className="fixed bottom-5 left-5 z-[90] flex flex-col gap-2 no-print" dir="rtl">
      {items.map((t) => (
        <div key={t.id} className={cx("anim-toast flex items-center gap-3 rounded-lg border-r-4 bg-ink-900 text-ink-100 px-4 py-3 shadow-xl shadow-ink-900/25 min-w-[260px] max-w-[360px]", tone[t.type])}>
          <Icon n={ic[t.type]} className="w-5 h-5 shrink-0" />
          <span className="text-[13px] leading-6 text-ink-100">{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Buttons ---------------- */
export function Btn({ children, onClick, variant = "primary", className = "", disabled, type = "button", title }: {
  children: React.ReactNode; onClick?: () => void; variant?: "primary" | "dark" | "ghost" | "danger" | "ok" | "outline" | "warn";
  className?: string; disabled?: boolean; type?: "button" | "submit"; title?: string;
}) {
  const v = {
    primary: "bg-brand-500 text-ink-900 hover:bg-brand-400 active:bg-brand-600 font-bold shadow-sm shadow-brand-500/30",
    dark: "bg-ink-900 text-ink-100 hover:bg-ink-700 font-semibold",
    ghost: "bg-transparent text-ink-600 hover:bg-ink-100",
    danger: "bg-nok-500 text-white hover:bg-nok-600 font-semibold",
    ok: "bg-ok-500 text-white hover:bg-ok-600 font-bold shadow-sm shadow-ok-500/30",
    warn: "bg-warn-500 text-white hover:bg-warn-600 font-semibold",
    outline: "bg-card border border-linedark text-ink-700 hover:border-brand-500 hover:text-ink-900 font-semibold",
  };
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
      className={cx("inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13.5px] transition-all duration-150 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none select-none", v[variant], className)}>
      {children}
    </button>
  );
}

/* ---------------- Form ---------------- */
export function Field({ label, required, hint, error, children, className }: {
  label: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[12.5px] font-semibold text-ink-600">
        {label} {required && <span className="text-nok-500">*</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11.5px] text-ink-400">{hint}</span>}
      {error && <span className="mt-1 block text-[11.5px] font-semibold text-nok-600">{error}</span>}
    </label>
  );
}
const ctl = "w-full rounded-lg border border-linedark bg-white px-3.5 py-2.5 text-[13.5px] text-ink-900 placeholder:text-ink-300 transition-colors focus:border-brand-500";
export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(ctl, p.className)} />;
}
export function Textarea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={cx(ctl, p.className)} />;
}
export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement> & { children: React.ReactNode }) {
  return <select {...p} className={cx(ctl, "cursor-pointer", p.className)} />;
}
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2.5 select-none group">
      <span className={cx("relative h-6 w-11 rounded-full transition-colors duration-200", checked ? "bg-ok-500" : "bg-ink-200")}>
        <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200", checked ? "right-[22px]" : "right-0.5")} />
      </span>
      {label && <span className="text-[13px] font-medium text-ink-700 group-hover:text-ink-900">{label}</span>}
    </button>
  );
}
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Icon n="search" className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-400" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || "جستجو…"}
        className={cx(ctl, "pr-10")} />
      {value && (
        <button onClick={() => onChange("")} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-nok-500"><Icon n="x" className="w-4 h-4" /></button>
      )}
    </div>
  );
}

/* ---------------- Badges ---------------- */
export function Badge({ children, tone = "gray", className }: { children: React.ReactNode; tone?: "gray" | "ok" | "nok" | "warn" | "steel" | "brand" | "ink"; className?: string }) {
  const t = {
    gray: "bg-ink-100 text-ink-600",
    ok: "bg-ok-50 text-ok-700 border border-ok-100",
    nok: "bg-nok-50 text-nok-700 border border-nok-100",
    warn: "bg-warn-50 text-warn-600 border border-warn-100",
    steel: "bg-steel-50 text-steel-600 border border-steel-100",
    brand: "bg-brand-500/15 text-brand-700 border border-brand-500/25",
    ink: "bg-ink-800 text-ink-100",
  };
  return <span className={cx("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-bold", t[tone], className)}>{children}</span>;
}
const statusTone: Record<string, "gray" | "steel" | "ok" | "nok"> = { draft: "gray", inprogress: "steel", completed: "ok", cancelled: "nok", active: "ok", inactive: "gray", maintenance: "warn" as never, open: "nok", inprogress_p: "steel", resolved: "ok", assigned: "steel", closed: "gray" };
export function StatusBadge({ s }: { s: string }) {
  return <Badge tone={statusTone[s] || "gray"}>{STATUS_FA[s] || s}</Badge>;
}
export function ResultBadge({ r }: { r?: string | null }) {
  if (!r) return <Badge>—</Badge>;
  return r === "ok"
    ? <Badge tone="ok"><Icon n="check" className="w-3.5 h-3.5" /> سالم (OK)</Badge>
    : <Badge tone="nok"><Icon n="alert" className="w-3.5 h-3.5" /> دارای مشکل (NOK)</Badge>;
}
export function CritBadge({ c }: { c: string }) {
  const tone = { low: "gray", medium: "steel", high: "warn", critical: "nok" } as Record<string, "gray" | "steel" | "warn" | "nok">;
  return <Badge tone={tone[c] || "gray"}>{CRIT_FA[c] || c}</Badge>;
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, footer, w = "max-w-lg" }: {
  open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; w?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-6 no-print" dir="rtl">
      <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-[2px] anim-fade" onClick={onClose} />
      <div className={cx("anim-pop relative w-full rounded-t-2xl sm:rounded-2xl bg-card shadow-2xl border border-line max-h-[92vh] flex flex-col", w)}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h3 className="font-display text-xl text-ink-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-nok-500 transition-colors"><Icon n="x" className="w-5 h-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-start gap-2.5 border-t border-line px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}
export function Confirm({ open, onClose, onYes, title, text, yesLabel = "بله، انجام شود", danger }: {
  open: boolean; onClose: () => void; onYes: () => void; title: string; text: React.ReactNode; yesLabel?: string; danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} w="max-w-md"
      footer={<>
        <Btn variant={danger ? "danger" : "primary"} onClick={() => { onYes(); onClose(); }}>{yesLabel}</Btn>
        <Btn variant="ghost" onClick={onClose}>انصراف</Btn>
      </>}>
      <div className="flex items-start gap-3">
        <span className={cx("mt-0.5 rounded-lg p-2.5", danger ? "bg-nok-50 text-nok-500" : "bg-warn-50 text-warn-500")}><Icon n="alert" className="w-6 h-6" /></span>
        <p className="text-[13.5px] leading-7 text-ink-700">{text}</p>
      </div>
    </Modal>
  );
}

/* ---------------- Tabs / Cards / Empty ---------------- */
export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: string; icon?: string; badge?: number }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-xl bg-ink-100/70 p-1.5 w-fit">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={cx("flex items-center gap-2 rounded-lg px-3.5 py-2 text-[12.5px] font-bold transition-all duration-150",
            active === t.id ? "bg-ink-900 text-brand-400 shadow-sm" : "text-ink-500 hover:text-ink-800 hover:bg-white/70")}>
          {t.icon && <Icon n={t.icon} className="w-4 h-4" />}
          {t.label}
          {t.badge != null && t.badge > 0 && <span className={cx("num rounded-md px-1.5 py-0.5 text-[10.5px]", active === t.id ? "bg-brand-500 text-ink-900" : "bg-nok-500 text-white")}>{fa(t.badge)}</span>}
        </button>
      ))}
    </div>
  );
}
export function Card({ children, className, title, action, pad = true }: { children: React.ReactNode; className?: string; title?: React.ReactNode; action?: React.ReactNode; pad?: boolean }) {
  return (
    <section className={cx("rounded-xl border border-line bg-card shadow-sm shadow-ink-900/[0.03]", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h3 className="font-display text-lg text-ink-900">{title}</h3>
          {action}
        </header>
      )}
      <div className={pad ? "p-5" : ""}>{children}</div>
    </section>
  );
}
export function Empty({ icon = "clipboard", title, sub, action }: { icon?: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      <span className="rounded-2xl border border-dashed border-linedark bg-paper p-4 text-ink-300"><Icon n={icon} className="w-9 h-9" sw={1.3} /></span>
      <p className="font-display text-xl text-ink-600">{title}</p>
      {sub && <p className="max-w-sm text-[12.5px] leading-6 text-ink-400">{sub}</p>}
      {action}
    </div>
  );
}
export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[26px] leading-tight text-ink-900">{title}</h1>
        {sub && <p className="mt-1 text-[13px] text-ink-500">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

/* ---------------- تقویم شمسی (DatePicker) ---------------- */
export function DatePicker({ value, onChange, label = "تاریخ" }: { value: string; onChange: (v: string) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const cur = jParse(value || jToday());
  const [view, setView] = useState({ jy: cur.jy, jm: cur.jm });
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, []);
  useEffect(() => { const c = jParse(value || jToday()); setView({ jy: c.jy, jm: c.jm }); }, [value, open]);
  const len = jMonthLength(view.jy, view.jm);
  const first = jParse(`${view.jy}-${String(view.jm).padStart(2, "0")}-01`);
  const g1 = toGreg(first.jy, first.jm, 1);
  const startW = (new Date(g1.gy, g1.gm - 1, g1.gd).getDay() + 1) % 7; // شنبه = 0
  const todayStr = jToday();
  const nav = (d: number) => {
    let jm = view.jm + d, jy = view.jy;
    if (jm < 1) { jm = 12; jy--; } if (jm > 12) { jm = 1; jy++; }
    setView({ jy, jm });
  };
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)} className={cx(ctl, "flex items-center justify-between cursor-pointer text-start")}>
        <span className="num font-semibold">{faDateSlash(value)}</span>
        <Icon n="calendar" className="w-4.5 h-4.5 text-ink-400" />
      </button>
      {open && (
        <div className="anim-pop absolute z-50 mt-2 w-[290px] rounded-xl border border-line bg-card p-3.5 shadow-2xl shadow-ink-900/10">
          <div className="mb-2.5 flex items-center justify-between">
            <button type="button" onClick={() => nav(1)} className="rounded-lg p-1.5 hover:bg-ink-100"><Icon n="chevronR" className="w-4 h-4" /></button>
            <span className="font-display text-base text-ink-900">{J_MONTHS[view.jm - 1]} <span className="num">{fa(view.jy)}</span></span>
            <button type="button" onClick={() => nav(-1)} className="rounded-lg p-1.5 hover:bg-ink-100"><Icon n="chevronL" className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {J_WEEKDAYS.map((w) => <span key={w} className="py-1 text-[10.5px] font-bold text-ink-400">{w}</span>)}
            {Array.from({ length: startW }).map((_, i) => <span key={"e" + i} />)}
            {Array.from({ length: len }).map((_, i) => {
              const d = i + 1;
              const ds = `${view.jy}-${String(view.jm).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              const sel = ds === value, isToday = ds === todayStr;
              return (
                <button type="button" key={d} onClick={() => { onChange(ds); setOpen(false); }}
                  className={cx("num rounded-lg py-1.5 text-[12.5px] font-semibold transition-colors",
                    sel ? "bg-brand-500 text-ink-900" : isToday ? "bg-brand-500/15 text-brand-700 hover:bg-brand-500/25" : "text-ink-700 hover:bg-ink-100")}>
                  {fa(d)}
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2.5">
            <button type="button" className="text-[11.5px] font-bold text-steel-600 hover:underline" onClick={() => { onChange(todayStr); setOpen(false); }}>امروز</button>
            <span className="text-[10.5px] text-ink-400">{label} — ثبت تاریخ گذشته مجاز است</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- PIN Pad (شناسایی تکنسین) ---------------- */
export function PinPad({ onDone, title = "رمز شناسایی را وارد کنید" }: { onDone: (pin: string) => void; title?: string }) {
  const [pin, setPin] = useState("");
  useEffect(() => { if (pin.length === 4) setTimeout(() => onDone(pin), 220); }, [pin, onDone]);
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
  return (
    <div className="mx-auto w-full max-w-[280px]">
      <p className="mb-3 text-center text-[12.5px] font-semibold text-ink-500">{title}</p>
      <div className="mb-4 flex justify-center gap-3" dir="ltr">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cx("h-4 w-4 rounded-full border-2 transition-all duration-200", i < pin.length ? "border-brand-500 bg-brand-500 scale-110" : "border-ink-200 bg-white")} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2" dir="ltr">
        {keys.map((k, i) => k === "" ? <span key={i} /> : (
          <button key={i} type="button"
            onClick={() => setPin((p) => k === "⌫" ? p.slice(0, -1) : p.length < 4 ? p + k : p)}
            className="num rounded-xl border border-line bg-white py-3.5 text-lg font-bold text-ink-800 shadow-sm transition-all hover:border-brand-500 hover:bg-brand-500/10 active:scale-95">
            {k === "⌫" ? <Icon n="chevronL" className="w-5 h-5 mx-auto" /> : fa(k)}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-[11px] text-ink-400">رمز پیش‌فرض همه اشخاص: <span className="num font-bold text-ink-600">{fa(1234)}</span></p>
    </div>
  );
}

/* ---------------- امضا ---------------- */
export function SignaturePad({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [has, setHas] = useState(!!value);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#1f242d";
    if (value) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, c.width, c.height); img.src = value; }
  }, []);
  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (ref.current!.width / r.width), y: (e.clientY - r.top) * (ref.current!.height / r.height) };
  };
  return (
    <div>
      <canvas ref={ref} width={560} height={170}
        className="w-full cursor-crosshair touch-none rounded-xl border-2 border-dashed border-linedark bg-white"
        onPointerDown={(e) => { drawing.current = true; const ctx = ref.current!.getContext("2d")!; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!drawing.current) return; const ctx = ref.current!.getContext("2d")!; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); setHas(true); }}
        onPointerUp={() => { drawing.current = false; onChange(ref.current!.toDataURL("image/png")); }} />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[11px] text-ink-400">با انگشت یا قلم، امضا کنید{has && " — ثبت شد ✓"}</span>
        <button type="button" className="text-[11.5px] font-bold text-nok-500 hover:underline"
          onClick={() => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setHas(false); onChange(""); }}>
          پاک کردن امضا
        </button>
      </div>
    </div>
  );
}

/* ---------------- عکس ---------------- */
export function PhotoInput({ value, onChange, required }: { value?: string; onChange: (v: string) => void; required?: boolean }) {
  const [err, setErr] = useState("");
  return (
    <div>
      <div className="flex items-start gap-3">
        {value ? (
          <div className="relative">
            <img src={value} alt="عکس ثبت‌شده" className="h-20 w-20 rounded-lg border border-line object-cover" />
            <button type="button" onClick={() => onChange("")} className="absolute -left-2 -top-2 rounded-full bg-nok-500 p-1 text-white shadow"><Icon n="x" className="w-3 h-3" /></button>
          </div>
        ) : (
          <label className={cx("flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-ink-400 transition-colors hover:border-brand-500 hover:text-brand-600", required ? "border-nok-300 border-dashed" : "border-linedark")}>
            <Icon n="camera" className="w-6 h-6" />
            <span className="text-[10px] font-bold">ثبت عکس</span>
            <input type="file" accept="image/*" capture="environment" className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try { onChange(await readImageFile(f)); setErr(""); }
                catch { setErr("خواندن عکس ممکن نشد — فایل دیگری انتخاب کنید."); }
              }} />
          </label>
        )}
        <p className="text-[11.5px] leading-5 text-ink-400">با دوربین تبلت عکس بگیرید یا از گالری انتخاب کنید. عکس فشرده شده و به رکورد کنترل متصل می‌شود.</p>
      </div>
      {err && <p className="mt-1 text-[11.5px] font-bold text-nok-600">{err}</p>}
    </div>
  );
}

/* ---------------- KPI ---------------- */
export function Kpi({ label, value, icon, tone = "ink", sub, onClick }: {
  label: string; value: number | string; icon: string; tone?: "ink" | "ok" | "nok" | "warn" | "brand" | "steel"; sub?: string; onClick?: () => void;
}) {
  const t = {
    ink: "text-ink-900", ok: "text-ok-600", nok: "text-nok-600", warn: "text-warn-600", brand: "text-brand-700", steel: "text-steel-600",
  };
  const chip = {
    ink: "bg-ink-100 text-ink-600", ok: "bg-ok-50 text-ok-600", nok: "bg-nok-50 text-nok-500", warn: "bg-warn-50 text-warn-500", brand: "bg-brand-500/15 text-brand-700", steel: "bg-steel-50 text-steel-500",
  };
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cx("group relative overflow-hidden rounded-xl border border-line bg-card p-4 text-start shadow-sm shadow-ink-900/[0.03] transition-all duration-200", onClick && "hover:-translate-y-0.5 hover:border-brand-500/50 hover:shadow-md cursor-pointer")}>
      <span className={cx("absolute -left-3 -top-3 h-14 w-14 rounded-full opacity-[0.08] transition-transform duration-300 group-hover:scale-125", tone === "ok" ? "bg-ok-500" : tone === "nok" ? "bg-nok-500" : tone === "warn" ? "bg-warn-500" : tone === "steel" ? "bg-steel-500" : "bg-brand-500")} />
      <div className="flex items-center justify-between">
        <span className={cx("rounded-lg p-2", chip[tone])}><Icon n={icon} className="w-4.5 h-4.5" /></span>
      </div>
      <p className={cx("num font-display mt-2.5 text-[30px] leading-none", t[tone])}>{fa(value)}</p>
      <p className="mt-1.5 text-[12px] font-semibold text-ink-500">{label}</p>
      {sub && <p className="mt-0.5 text-[10.5px] text-ink-400">{sub}</p>}
    </button>
  );
}

export function AutoSaveChip({ state, time }: { state: "idle" | "saving" | "saved"; time: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors",
      state === "saving" ? "border-warn-100 bg-warn-50 text-warn-600" : "border-ok-100 bg-ok-50 text-ok-700")}>
      {state === "saving"
        ? <><span className="h-2 w-2 rounded-full bg-warn-500 dot-live" /> در حال ذخیره…</>
        : <><Icon n="check" className="w-3.5 h-3.5" /> ذخیره شد — <span className="num">{time}</span></>}
    </span>
  );
}
