import { fa } from "../lib/utils";
import { cx } from "../lib/utils";

/* نمودار میله‌ای دوبخشی (OK/NOK) — روزهای اخیر */
export function StackedBars({ data, h = 150 }: { data: { label: string; ok: number; nok: number; draft?: number }[]; h?: number }) {
  const max = Math.max(1, ...data.map((d) => d.ok + d.nok + (d.draft || 0)));
  return (
    <div className="flex items-end gap-2.5" style={{ height: h }}>
      {data.map((d, i) => {
        const total = d.ok + d.nok + (d.draft || 0);
        return (
          <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="num text-[10.5px] font-bold text-ink-400 opacity-0 transition-opacity group-hover:opacity-100">
              {fa(total)}
            </span>
            <div className="flex w-full max-w-[46px] flex-col-reverse overflow-hidden rounded-md bg-ink-100/60" style={{ height: `${(total / max) * 78}%`, minHeight: total ? 8 : 3 }}>
              <div className="anim-bar w-full bg-ok-500 transition-colors group-hover:bg-ok-600" style={{ height: total ? `${(d.ok / total) * 100}%` : 0 }} title={`سالم: ${fa(d.ok)}`} />
              <div className="anim-bar w-full bg-nok-500 transition-colors group-hover:bg-nok-600" style={{ height: total ? `${(d.nok / total) * 100}%` : 0, animationDelay: "0.08s" }} title={`مشکل: ${fa(d.nok)}`} />
              <div className="w-full bg-ink-300" style={{ height: total ? `${((d.draft || 0) / total) * 100}%` : 0 }} title={`ناتمام: ${fa(d.draft || 0)}`} />
            </div>
            <span className="text-[10px] font-semibold text-ink-500">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/* دونات OK/NOK */
export function Donut({ ok, nok, centerLabel }: { ok: number; nok: number; centerLabel?: string }) {
  const total = Math.max(1, ok + nok);
  const okPct = (ok / total) * 100;
  const R = 52, C = 2 * Math.PI * R;
  return (
    <div className="relative mx-auto h-[140px] w-[140px]">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle cx="64" cy="64" r={R} fill="none" stroke="var(--color-nok-500)" strokeWidth="16" opacity="0.85" />
        <circle cx="64" cy="64" r={R} fill="none" stroke="var(--color-ok-500)" strokeWidth="16"
          strokeDasharray={`${(okPct / 100) * C} ${C}`} strokeLinecap="butt"
          style={{ transition: "stroke-dasharray 0.9s cubic-bezier(0.3,0.8,0.3,1)" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num font-display text-[26px] leading-none text-ink-900">{fa(Math.round(okPct))}٪</span>
        <span className="mt-1 text-[10.5px] font-semibold text-ink-400">{centerLabel || "سالم"}</span>
      </div>
    </div>
  );
}

/* میله‌ای افقی — واحد/تجهیز/شیفت/شخص */
export function HBars({ items, tone = "brand", unit }: { items: { label: string; value: number; sub?: string }[]; tone?: "brand" | "nok" | "steel" | "ok"; unit?: string }) {
  const max = Math.max(1, ...items.map((x) => x.value));
  const color = { brand: "bg-brand-500", nok: "bg-nok-500", steel: "bg-steel-500", ok: "bg-ok-500" }[tone];
  if (!items.length) return <p className="py-6 text-center text-[12px] text-ink-400">داده‌ای در این بازه وجود ندارد.</p>;
  return (
    <div className="space-y-3">
      {items.map((x, i) => (
        <div key={i}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="truncate text-[12px] font-semibold text-ink-700">{x.label} {x.sub && <span className="font-normal text-ink-400">— {x.sub}</span>}</span>
            <span className="num text-[12px] font-bold text-ink-900">{fa(x.value)}{unit ? ` ${unit}` : ""}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink-100">
            <div className={cx("anim-width h-full rounded-full", color)} style={{ width: `${(x.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* جرقه‌خط (Sparkline) برای Meter */
export function Spark({ points, tone = "steel" }: { points: number[]; tone?: "steel" | "brand" | "ok" }) {
  if (points.length < 2) return <div className="flex h-12 items-center justify-center text-[11px] text-ink-300">داده کافی نیست</div>;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const W = 220, H = 48;
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${(i / (points.length - 1)) * W},${H - 6 - ((p - min) / span) * (H - 14)}`).join(" ");
  const stroke = { steel: "var(--color-steel-500)", brand: "var(--color-brand-500)", ok: "var(--color-ok-500)" }[tone];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-12 w-full" preserveAspectRatio="none">
      <path d={path} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`${path} L${W},${H} L0,${H} Z`} fill={stroke} opacity="0.09" />
    </svg>
  );
}
