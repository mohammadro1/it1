import { useMemo, useState } from "react";
import { toGregorian } from "jalaali-js";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, Kpi, ResultBadge, StatusBadge, toast } from "../components/ui";
import { Donut, HBars, StackedBars } from "../components/charts";
import { currentUser, mutate, useDB } from "../lib/store";
import { byId, fa, faDate, faTime, jAddDays, jToday, jParse, J_MONTHS, personName } from "../lib/utils";
import { J_WEEKDAYS } from "../lib/utils";

export type NavFn = (page: string, params?: Record<string, string>) => void;

const WIDGETS = [
  { id: "trend", label: "روند ۷ روز اخیر" },
  { id: "oknok", label: "نسبت OK / NOK" },
  { id: "units", label: "کنترل بر اساس واحد" },
  { id: "shifts", label: "کنترل بر اساس شیفت" },
  { id: "inspectors", label: "عملکرد بازرسان" },
  { id: "latest", label: "آخرین کنترل‌ها" },
  { id: "problems", label: "مشکلات باز" },
];

export default function Dashboard({ nav }: { nav: NavFn }) {
  const db = useDB();
  const today = jToday();
  const [customize, setCustomize] = useState(false);
  const u = currentUser();
  const prefs = db.dashboardPrefs[u?.id || ""] ?? WIDGETS.map((w) => w.id);
  const on = (id: string) => prefs.includes(id);
  const toggleWidget = (id: string) => {
    mutate((d) => {
      const cur = d.dashboardPrefs[u!.id] ?? WIDGETS.map((w) => w.id);
      d.dashboardPrefs[u!.id] = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    });
  };

  const s = useMemo(() => {
    const completed = db.controls.filter((c) => c.status === "completed");
    const todayControls = db.controls.filter((c) => c.actualDate === today && c.status !== "cancelled");
    const done = todayControls.filter((c) => c.status === "completed");
    const ok = completed.filter((c) => c.result === "ok").length;
    const nok = completed.filter((c) => c.result === "nok").length;
    const openProblems = db.problems.filter((p) => p.status !== "resolved");
    const critProblems = openProblems.filter((p) => (byId(db.priorities, p.priorityId)?.level ?? 0) >= 3);
    const days = Array.from({ length: 7 }, (_, i) => jAddDays(today, i - 6)).map((d) => {
      const list = db.controls.filter((c) => c.actualDate === d && c.status === "completed");
      const { jd, jm } = jParse(d);
      return {
        label: `${J_WEEKDAYS[weekdayIdx(d)]} ${fa(jd)}`,
        tip: `${fa(jd)} ${J_MONTHS[jm - 1]}`,
        ok: list.filter((c) => c.result === "ok").length,
        nok: list.filter((c) => c.result === "nok").length,
        draft: db.controls.filter((c) => c.actualDate === d && (c.status === "draft" || c.status === "inprogress")).length,
      };
    });
    const byUnit = db.units.map((un) => ({
      label: un.name,
      value: completed.filter((c) => byId(db.equipment, c.equipmentId)?.unitId === un.id).length,
    })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
    const byShift = db.shifts.map((sh) => ({
      label: `${sh.name} (${sh.start}–${sh.end})`,
      value: completed.filter((c) => c.shiftId === sh.id).length,
    }));
    const inspCount = new Map<string, { ok: number; nok: number }>();
    completed.forEach((c) => {
      if (!c.inspectorId) return;
      const cur = inspCount.get(c.inspectorId) || { ok: 0, nok: 0 };
      if (c.result === "nok") cur.nok++; else cur.ok++;
      inspCount.set(c.inspectorId, cur);
    });
    const inspectors = [...inspCount.entries()].map(([pid, v]) => ({
      label: personName(byId(db.persons, pid)),
      value: v.ok + v.nok,
      sub: `${v.nok} NOK`,
    })).sort((a, b) => b.value - a.value).slice(0, 6);
    return { todayControls, done, ok, nok, openProblems, critProblems, days, byUnit, byShift, inspectors, completed };
  }, [db, today]);

  const latest = [...db.controls].filter((c) => c.status !== "cancelled").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  const openP = db.problems.filter((p) => p.status !== "resolved").sort((a, b) => (byId(db.priorities, b.priorityId)?.level ?? 0) - (byId(db.priorities, a.priorityId)?.level ?? 0)).slice(0, 6);

  return (
    <div>
      {/* سربرگ داشبورد */}
      <div className="relative mb-6 overflow-hidden rounded-2xl bg-ink-900 p-6 sm:p-7">
        <div className="grid-dark absolute inset-0" />
        <div className="hazard absolute inset-y-0 left-0 w-2.5 opacity-90" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11.5px] font-bold text-brand-400">{faDate(today)} — {db.company.name} / {db.company.site}</p>
            <h1 className="font-display mt-1 text-[28px] leading-tight text-white">مرکز کنترل روزانه تجهیزات</h1>
            <p className="mt-1 text-[12.5px] text-ink-300">
              امروز <b className="num text-brand-400">{fa(s.todayControls.length)}</b> کنترل ثبت شده — <b className="num text-ok-500">{fa(s.done.length)}</b> تکمیل، <b className="num text-nok-500">{fa(s.openProblems.length)}</b> مشکل باز
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Btn variant="primary" onClick={() => nav("control")} className="py-3 text-[14px]">
              <Icon n="play" className="w-4.5 h-4.5" /> شروع کنترل روزانه
            </Btn>
            <button onClick={() => setCustomize(!customize)} title="شخصی‌سازی داشبورد"
              className="rounded-lg border border-ink-700 bg-ink-850 p-3 text-ink-300 transition-colors hover:border-brand-500 hover:text-brand-400">
              <Icon n="sliders" className="w-5 h-5" />
            </button>
          </div>
        </div>
        {customize && (
          <div className="anim-fade relative mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-ink-700 bg-ink-850/90 p-3">
            <span className="text-[11.5px] font-bold text-ink-300">ویجت‌های داشبورد:</span>
            {WIDGETS.map((w) => (
              <button key={w.id} onClick={() => toggleWidget(w.id)}
                className={`rounded-lg border px-3 py-1.5 text-[11.5px] font-bold transition-all ${on(w.id) ? "border-brand-500 bg-brand-500/15 text-brand-400" : "border-ink-700 text-ink-400 hover:text-ink-200"}`}>
                {on(w.id) ? "✓ " : ""}{w.label}
              </button>
            ))}
            <span className="ms-auto text-[10.5px] text-ink-500">تنظیمات برای کاربر شما ذخیره می‌شود</span>
          </div>
        )}
      </div>

      {/* KPIها — همه از دیتابیس */}
      <div className="stagger grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        <Kpi label="کل تجهیزات" value={db.equipment.length} icon="box" tone="ink" sub={`${db.equipment.filter((e) => e.status === "active").length} فعال`} onClick={() => nav("equipment")} />
        <Kpi label="کنترل‌های امروز" value={s.todayControls.length} icon="clipboard" tone="brand" sub={`${fa(s.done.length)} تکمیل‌شده`} onClick={() => nav("reports")} />
        <Kpi label="در حال انجام" value={db.controls.filter((c) => c.status === "inprogress").length} icon="clock" tone="steel" onClick={() => nav("control")} />
        <Kpi label="پیش‌نویس (Draft)" value={db.controls.filter((c) => c.status === "draft").length} icon="file" tone="warn" onClick={() => nav("control")} />
        <Kpi label="مشکلات باز" value={s.openProblems.length} icon="wrench" tone="nok" sub={`${fa(s.critProblems.length)} بحرانی/زیاد`} onClick={() => nav("problems")} />
        <Kpi label="سالم (OK) کل" value={s.ok} icon="check" tone="ok" onClick={() => nav("reports")} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {on("trend") && (
          <Card title="روند کنترل روزانه — ۷ روز اخیر" className="xl:col-span-2"
            action={<Badge tone="brand">OK / NOK / ناتمام</Badge>}>
            <StackedBars data={s.days} h={170} />
            <div className="mt-4 flex items-center gap-5 border-t border-dashed border-line pt-3 text-[11.5px] font-semibold text-ink-500">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-ok-500" /> سالم (OK)</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-nok-500" /> دارای مشکل (NOK)</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-ink-300" /> ناتمام</span>
            </div>
          </Card>
        )}
        {on("oknok") && (
          <Card title="نسبت سلامت">
            <Donut ok={s.ok} nok={s.nok} centerLabel={`از ${fa(s.completed.length)} کنترل تکمیل‌شده`} />
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-ok-50 py-2.5"><p className="num font-display text-xl text-ok-600">{fa(s.ok)}</p><p className="text-[10.5px] font-bold text-ok-700">سالم (OK)</p></div>
              <div className="rounded-lg bg-nok-50 py-2.5"><p className="num font-display text-xl text-nok-600">{fa(s.nok)}</p><p className="text-[10.5px] font-bold text-nok-700">دارای مشکل (NOK)</p></div>
            </div>
          </Card>
        )}
        {on("units") && <Card title="کنترل بر اساس واحد"><HBars items={s.byUnit} tone="brand" /></Card>}
        {on("shifts") && <Card title="کنترل بر اساس شیفت"><HBars items={s.byShift} tone="steel" /></Card>}
        {on("inspectors") && <Card title="عملکرد بازرسان"><HBars items={s.inspectors} tone="ok" unit="کنترل" /></Card>}

        {on("latest") && (
          <Card title="آخرین کنترل‌ها" className={on("problems") ? "" : "xl:col-span-2"} pad={false}
            action={<button className="text-[11.5px] font-bold text-steel-600 hover:underline" onClick={() => nav("reports")}>مشاهده همه</button>}>
            <div className="divide-y divide-line">
              {latest.map((c) => {
                const eq = byId(db.equipment, c.equipmentId);
                return (
                  <button key={c.id} onClick={() => c.status === "completed" ? nav("eq", { id: c.equipmentId }) : nav("runner", { id: c.id })}
                    className="flex w-full items-center gap-3 px-5 py-3 text-start transition-colors hover:bg-paper">
                    <span className={`rounded-lg p-2 ${c.result === "nok" ? "bg-nok-50 text-nok-500" : c.result === "ok" ? "bg-ok-50 text-ok-600" : "bg-ink-100 text-ink-400"}`}>
                      <Icon n={c.result === "nok" ? "alert" : "clipboard"} className="w-4.5 h-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-ink-800">{eq?.name || "—"}</span>
                      <span className="block text-[11px] text-ink-400">{personName(byId(db.persons, c.inspectorId))} — {byId(db.shifts, c.shiftId)?.name || "—"}</span>
                    </span>
                    <span className="num text-[11px] font-semibold text-ink-400">{faDate(c.actualDate)}<br />{faTime(c.updatedAt)}</span>
                    <span className="flex flex-col items-end gap-1"><StatusBadge s={c.status} /><ResultBadge r={c.result} /></span>
                  </button>
                );
              })}
              {!latest.length && <p className="px-5 py-8 text-center text-[12.5px] text-ink-400">در این بازه هیچ کنترل روزانه‌ای ثبت نشده است.</p>}
            </div>
          </Card>
        )}

        {on("problems") && (
          <Card title="مشکلات باز (NOK)" pad={false}
            action={<Badge tone="nok"><Icon n="alert" className="w-3.5 h-3.5" />{fa(openP.length)}</Badge>}>
            <div className="divide-y divide-line">
              {openP.map((p) => {
                const pr = byId(db.priorities, p.priorityId);
                const eq = byId(db.equipment, p.equipmentId);
                return (
                  <button key={p.id} onClick={() => nav("problems")} className="flex w-full items-start gap-3 px-5 py-3 text-start transition-colors hover:bg-paper">
                    <Badge tone={pr?.level === 4 ? "nok" : pr?.level === 3 ? "warn" : "steel"}>{pr?.name}</Badge>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-bold text-ink-800">{eq?.name} — {p.itemTitle}</span>
                      <span className="block truncate text-[11px] text-ink-400">{p.description}</span>
                    </span>
                    <span className="num text-[10.5px] font-bold text-ink-400">{faDate(p.actualDate)}</span>
                  </button>
                );
              })}
              {!openP.length && <p className="px-5 py-8 text-center text-[12.5px] text-ok-600 font-semibold">هیچ مشکل بازی وجود ندارد ✓</p>}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function weekdayIdx(dateStr: string): number {
  // شنبه=0 … بر اساس محاسبه میلادی
  const { jy, jm, jd } = jParse(dateStr);
  const g = toGregorian(jy, jm, jd);
  return (new Date(g.gy, g.gm - 1, g.gd).getDay() + 1) % 7;
}
