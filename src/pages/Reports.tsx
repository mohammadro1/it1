import { useMemo, useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, DatePicker, Empty, PageHead, ResultBadge, Select, StatusBadge, toast } from "../components/ui";
import { audit, can, useDB } from "../lib/store";
import { byId, downloadCSV, fa, faDate, faDateSlash, faDateTime, jAddDays, jToday, personName } from "../lib/utils";
import type { NavFn } from "./Dashboard";

const REPORTS = [
  { id: "controls", label: "گزارش کنترل‌های روزانه", icon: "clipboard" },
  { id: "nok", label: "گزارش NOK و مشکلات", icon: "wrench" },
  { id: "equipment", label: "گزارش تجهیزات", icon: "box" },
  { id: "inspectors", label: "عملکرد بازرسان", icon: "users" },
  { id: "audit", label: "گزارش Audit", icon: "shield" },
];

export default function Reports({ nav }: { nav: NavFn }) {
  const db = useDB();
  const [kind, setKind] = useState("controls");
  const [from, setFrom] = useState(jAddDays(jToday(), -14));
  const [to, setTo] = useState(jToday());
  const [fShift, setFShift] = useState("all");
  const [fUnit, setFUnit] = useState("all");
  const [fGroup, setFGroup] = useState("all");
  const [fEq, setFEq] = useState("all");
  const [fStatus, setFStatus] = useState("all");
  const [fResult, setFResult] = useState("all");
  const [fPriority, setFPriority] = useState("all");

  const controls = useMemo(() => db.controls.filter((c) => {
    if (c.actualDate < from || c.actualDate > to) return false;
    const eq = byId(db.equipment, c.equipmentId);
    if (fShift !== "all" && c.shiftId !== fShift) return false;
    if (fUnit !== "all" && eq?.unitId !== fUnit) return false;
    if (fGroup !== "all" && eq?.groupId !== fGroup) return false;
    if (fEq !== "all" && c.equipmentId !== fEq) return false;
    if (fStatus !== "all" && c.status !== fStatus) return false;
    if (fResult !== "all" && c.result !== fResult) return false;
    if (kind === "nok" && c.result !== "nok") return false;
    return true;
  }).sort((a, b) => b.actualDate.localeCompare(a.actualDate)), [db, from, to, fShift, fUnit, fGroup, fEq, fStatus, fResult, kind]);

  const problems = useMemo(() => db.problems.filter((p) => {
    if (p.actualDate < from || p.actualDate > to) return false;
    const eq = byId(db.equipment, p.equipmentId);
    if (fUnit !== "all" && eq?.unitId !== fUnit) return false;
    if (fGroup !== "all" && eq?.groupId !== fGroup) return false;
    if (fEq !== "all" && p.equipmentId !== fEq) return false;
    if (fShift !== "all" && p.shiftId !== fShift) return false;
    if (fPriority !== "all" && p.priorityId !== fPriority) return false;
    return true;
  }).sort((a, b) => b.actualDate.localeCompare(a.actualDate)), [db, from, to, fUnit, fGroup, fEq, fShift, fPriority]);

  const exportCSV = () => {
    if (!can("reports.export")) { toast("شما دسترسی خروجی گزارش ندارید.", "err"); return; }
    const name = `NDEIS-${kind}-${from}-to-${to}.csv`;
    if (kind === "controls" || kind === "nok") {
      const rows: (string | number)[][] = [["شماره کنترل", "تاریخ واقعی", "تجهیز", "واحد", "شیفت", "بازرس", "وضعیت", "نتیجه", "تعداد پاسخ", "تاریخ ثبت در سیستم"]];
      controls.forEach((c) => rows.push([
        c.controlNo, faDateSlash(c.actualDate), byId(db.equipment, c.equipmentId)?.name || "", byId(db.units, byId(db.equipment, c.equipmentId)?.unitId || "")?.name || "",
        byId(db.shifts, c.shiftId)?.name || "", personName(byId(db.persons, c.inspectorId)), c.status, c.result || "", Object.keys(c.responses).length, faDateTime(c.completedAt || c.updatedAt),
      ]));
      downloadCSV(name, rows);
    } else if (kind === "equipment") {
      const rows: (string | number)[][] = [["تجهیز", "کد", "بارکد", "گروه", "واحد", "اهمیت", "کل کنترل", "OK", "NOK", "مشکلات باز", "ساعت کارکرد"]];
      db.equipment.filter((e) => fGroup === "all" || e.groupId === fGroup).forEach((e) => {
        const cs = db.controls.filter((c) => c.equipmentId === e.id && c.status === "completed" && c.actualDate >= from && c.actualDate <= to);
        rows.push([e.name, e.code, e.barcode, byId(db.equipGroups, e.groupId)?.name || "", byId(db.units, e.unitId)?.name || "", e.criticality,
          cs.length, cs.filter((c) => c.result === "ok").length, cs.filter((c) => c.result === "nok").length,
          db.problems.filter((p) => p.equipmentId === e.id && p.status !== "resolved").length, e.meterEnabled ? e.meterHours : "—"]);
      });
      downloadCSV(name, rows);
    } else if (kind === "inspectors") {
      const rows: (string | number)[][] = [["بازرس", "کد پرسنلی", "تعداد کنترل", "OK", "NOK", "مشکلات ثبت‌شده"]];
      inspectorStats().forEach((s) => rows.push([s.name, s.code, s.total, s.ok, s.nok, s.problems]));
      downloadCSV(name, rows);
    } else {
      const rows: (string | number)[][] = [["زمان", "کاربر", "عملیات", "موجودیت", "شناسه", "شرح", "مقدار قبلی", "مقدار جدید"]];
      db.audit.filter((a) => a.at >= isoOf(from) && a.at <= isoOf(to, "23:59")).forEach((a) => rows.push([faDateTime(a.at), a.username, a.action, a.entity, a.entityId, a.details, a.oldValue || "", a.newValue || ""]));
      downloadCSV(name, rows);
    }
    audit("EXPORT", "Report", kind, `خروجی CSV گزارش «${REPORTS.find((r) => r.id === kind)?.label}» — فیلتر: ${faDateSlash(from)} تا ${faDateSlash(to)}`);
    toast("خروجی CSV دقیقاً مطابق فیلتر فعلی دانلود شد.", "ok");
  };

  const inspectorStats = () => {
    const map = new Map<string, { name: string; code: string; total: number; ok: number; nok: number; problems: number }>();
    db.controls.filter((c) => c.status === "completed" && c.actualDate >= from && c.actualDate <= to && c.inspectorId).forEach((c) => {
      const p = byId(db.persons, c.inspectorId)!;
      const cur = map.get(p.id) || { name: personName(p), code: p.personnelCode, total: 0, ok: 0, nok: 0, problems: 0 };
      cur.total++;
      if (c.result === "ok") cur.ok++; else cur.nok++;
      cur.problems += db.problems.filter((x) => x.controlId === c.id).length;
      map.set(p.id, cur);
    });
    return [...map.values()].sort((a, b) => b.total - a.total);
  };

  const sel = "min-w-[130px] flex-1 sm:flex-none";

  return (
    <div>
      <PageHead title="گزارش‌های کنترل روزانه" sub="همه گزارش‌ها از دیتابیس تغذیه می‌شوند — خروجی دقیقاً مطابق فیلتر فعلی است"
        actions={<>
          <Btn variant="outline" onClick={() => window.print()}><Icon n="printer" className="w-4 h-4" /> چاپ / PDF</Btn>
          <Btn onClick={exportCSV}><Icon n="download" className="w-4 h-4" /> خروجی Excel / CSV</Btn>
        </>} />

      {/* نوع گزارش */}
      <div className="no-print mb-4 flex flex-wrap gap-2">
        {REPORTS.map((r) => (
          <button key={r.id} onClick={() => setKind(r.id)}
            className={`flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-[12.5px] font-bold transition-all active:scale-[0.97] ${kind === r.id ? "border-ink-900 bg-ink-900 text-brand-400 shadow-md" : "border-line bg-card text-ink-500 hover:border-ink-300 hover:text-ink-800"}`}>
            <Icon n={r.icon} className="w-4.5 h-4.5" /> {r.label}
          </button>
        ))}
      </div>

      {/* فیلترها */}
      <Card className="no-print mb-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block"><span className="mb-1 block text-[11px] font-bold text-ink-500">از تاریخ</span><DatePicker value={from} onChange={setFrom} /></label>
          <label className="block"><span className="mb-1 block text-[11px] font-bold text-ink-500">تا تاریخ</span><DatePicker value={to} onChange={setTo} /></label>
          <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">شیفت</span>
            <Select value={fShift} onChange={(e) => setFShift(e.target.value)}><option value="all">همه</option>{db.shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></label>
          <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">واحد</span>
            <Select value={fUnit} onChange={(e) => setFUnit(e.target.value)}><option value="all">همه</option>{db.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></label>
          <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">گروه تجهیز</span>
            <Select value={fGroup} onChange={(e) => setFGroup(e.target.value)}><option value="all">همه</option>{db.equipGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></label>
          <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">تجهیز</span>
            <Select value={fEq} onChange={(e) => setFEq(e.target.value)}><option value="all">همه</option>{db.equipment.map((eq) => <option key={eq.id} value={eq.id}>{eq.name}</option>)}</Select></label>
          {(kind === "controls") && <>
            <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">وضعیت</span>
              <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="all">همه</option>{["draft", "inprogress", "completed", "cancelled"].map((s) => <option key={s} value={s}>{{ draft: "پیش‌نویس", inprogress: "در حال انجام", completed: "تکمیل‌شده", cancelled: "لغوشده" }[s as "draft"]}</option>)}</Select></label>
            <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">نتیجه</span>
              <Select value={fResult} onChange={(e) => setFResult(e.target.value)}><option value="all">همه</option><option value="ok">OK</option><option value="nok">NOK</option></Select></label>
          </>}
          {kind === "nok" && (
            <label className={`block ${sel}`}><span className="mb-1 block text-[11px] font-bold text-ink-500">اولویت</span>
              <Select value={fPriority} onChange={(e) => setFPriority(e.target.value)}><option value="all">همه</option>{db.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></label>
          )}
          <button className="mb-0.5 text-[12px] font-bold text-nok-500 hover:underline" onClick={() => { setFShift("all"); setFUnit("all"); setFGroup("all"); setFEq("all"); setFStatus("all"); setFResult("all"); setFPriority("all"); }}>حذف فیلترها</button>
        </div>
        <p className="num mt-3 border-t border-dashed border-line pt-3 text-[11.5px] text-ink-400">
          بازه: {faDateSlash(from)} تا {faDateSlash(to)} — {kind === "equipment" ? `${fa(db.equipment.length)} تجهیز` : kind === "nok" ? `${fa(problems.length)} رکورد` : `${fa(controls.length)} رکورد`}
        </p>
      </Card>

      {/* جدول گزارش */}
      <div className="print-area">
        {(kind === "controls" || kind === "nok") && (
          controls.length ? (
            <div className="overflow-x-auto rounded-xl border border-line bg-card">
              <table className="w-full min-w-[860px] text-[12.5px]">
                <thead className="bg-paper text-[11px] text-ink-500">
                  <tr>{["شماره", "تاریخ واقعی", "تجهیز", "شیفت", "بازرس", "وضعیت", "نتیجه", "پاسخ‌ها", "ثبت در سیستم"].map((h) => <th key={h} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {controls.map((c) => {
                    const eq = byId(db.equipment, c.equipmentId);
                    const answered = Object.values(c.responses);
                    const nokN = answered.filter((r) => r.value === "nok" || r.numericStatus === "critical").length;
                    return (
                      <tr key={c.id} className="transition-colors hover:bg-paper/70">
                        <td className="num px-4 py-3"><button className="font-bold text-steel-600 hover:underline" onClick={() => c.status === "completed" ? nav("eq", { id: c.equipmentId }) : nav("runner", { id: c.id })}>{c.controlNo}</button></td>
                        <td className="px-4 py-3 font-semibold text-ink-800">{faDate(c.actualDate)}</td>
                        <td className="px-4 py-3">{eq?.name} <span className="num text-[10.5px] text-ink-400">({eq?.code})</span></td>
                        <td className="px-4 py-3">{byId(db.shifts, c.shiftId)?.name || "—"}</td>
                        <td className="px-4 py-3">{personName(byId(db.persons, c.inspectorId))}</td>
                        <td className="px-4 py-3"><StatusBadge s={c.status} /></td>
                        <td className="px-4 py-3"><ResultBadge r={c.result} /></td>
                        <td className="num px-4 py-3 text-[11.5px]">{fa(answered.length)} پاسخ — {fa(nokN)} NOK</td>
                        <td className="num px-4 py-3 text-[11px] text-ink-400">{faDateTime(c.completedAt || c.updatedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Card><Empty icon="clipboard" title="در این بازه هیچ کنترل روزانه‌ای ثبت نشده است" sub="فیلتر تاریخ یا شرایط را تغییر دهید." /></Card>
        )}

        {kind === "nok" && problems.length > 0 && (
          <Card className="mt-5" title="جزئیات مشکلات ثبت‌شده در بازه" pad={false}>
            <div className="divide-y divide-line">
              {problems.map((p) => {
                const pr = byId(db.priorities, p.priorityId);
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <Badge tone={pr?.level === 4 ? "nok" : pr?.level === 3 ? "warn" : "steel"}>{pr?.name}</Badge>
                    <span className="num font-bold text-steel-600">{p.code}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-bold text-ink-900">{byId(db.equipment, p.equipmentId)?.name} — {p.itemTitle}</span>
                      <span className="block truncate text-[11.5px] text-ink-400">{p.description} — محل: {byId(db.failureLocations, p.failureLocationId)?.name || "—"}</span>
                    </span>
                    {p.mrId && <Badge tone="brand"><Icon n="send" className="w-3 h-3" /> {byId(db.requests, p.mrId)?.code}</Badge>}
                    <StatusBadge s={p.status === "inprogress" ? "inprogress_p" : p.status} />
                    <span className="num text-[11px] text-ink-400">{faDate(p.actualDate)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {kind === "equipment" && (
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[820px] text-[12.5px]">
              <thead className="bg-paper text-[11px] text-ink-500">
                <tr>{["تجهیز", "گروه", "واحد", "اهمیت", "کنترل در بازه", "OK", "NOK", "مشکلات باز", "ساعت کارکرد"].map((h) => <th key={h} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {db.equipment.filter((e) => fGroup === "all" || e.groupId === fGroup).map((e) => {
                  const cs = db.controls.filter((c) => c.equipmentId === e.id && c.status === "completed" && c.actualDate >= from && c.actualDate <= to);
                  const okN = cs.filter((c) => c.result === "ok").length;
                  const nokN = cs.filter((c) => c.result === "nok").length;
                  const open = db.problems.filter((p) => p.equipmentId === e.id && p.status !== "resolved").length;
                  return (
                    <tr key={e.id} className="cursor-pointer transition-colors hover:bg-paper/70" onClick={() => nav("eq", { id: e.id })}>
                      <td className="px-4 py-3 font-bold text-ink-900">{e.name} <span className="num text-[10.5px] font-normal text-ink-400">({e.code})</span></td>
                      <td className="px-4 py-3">{byId(db.equipGroups, e.groupId)?.name}</td>
                      <td className="px-4 py-3">{byId(db.units, e.unitId)?.name || "—"}</td>
                      <td className="px-4 py-3">{{ low: "کم", medium: "متوسط", high: "زیاد", critical: "بحرانی" }[e.criticality]}</td>
                      <td className="num px-4 py-3 font-bold">{fa(cs.length)}</td>
                      <td className="num px-4 py-3 font-bold text-ok-600">{fa(okN)}</td>
                      <td className="num px-4 py-3 font-bold text-nok-600">{fa(nokN)}</td>
                      <td className="px-4 py-3">{open ? <Badge tone="nok">{fa(open)}</Badge> : <Badge tone="ok">۰</Badge>}</td>
                      <td className="num px-4 py-3">{e.meterEnabled ? `${fa(e.meterHours)} ${e.meterUnit}` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {kind === "inspectors" && (
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[640px] text-[12.5px]">
              <thead className="bg-paper text-[11px] text-ink-500">
                <tr>{["بازرس", "کد پرسنلی", "تعداد کنترل", "OK", "NOK", "مشکلات ثبت‌شده", "نرخ سلامت"].map((h) => <th key={h} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {inspectorStats().map((s) => (
                  <tr key={s.code} className="transition-colors hover:bg-paper/70">
                    <td className="px-4 py-3 font-bold text-ink-900">{s.name}</td>
                    <td className="num px-4 py-3 text-steel-600">{fa(s.code)}</td>
                    <td className="num px-4 py-3 font-bold">{fa(s.total)}</td>
                    <td className="num px-4 py-3 font-bold text-ok-600">{fa(s.ok)}</td>
                    <td className="num px-4 py-3 font-bold text-nok-600">{fa(s.nok)}</td>
                    <td className="num px-4 py-3">{fa(s.problems)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2"><div className="h-2 w-24 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-ok-500" style={{ width: `${s.total ? (s.ok / s.total) * 100 : 0}%` }} /></div><span className="num text-[11px] font-bold text-ink-500">{fa(s.total ? Math.round((s.ok / s.total) * 100) : 0)}٪</span></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {kind === "audit" && (
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[760px] text-[12.5px]">
              <thead className="bg-paper text-[11px] text-ink-500">
                <tr>{["زمان", "کاربر", "عملیات", "موجودیت", "شرح", "قبلی ← جدید"].map((h) => <th key={h} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...db.audit].reverse().filter((a) => a.at >= isoOf(from) && a.at <= isoOf(to, "23:59")).slice(0, 300).map((a) => (
                  <tr key={a.id} className="transition-colors hover:bg-paper/70">
                    <td className="num px-4 py-3 text-[11px] text-ink-500">{faDateTime(a.at)}</td>
                    <td className="num px-4 py-3 font-bold text-ink-800">{a.username}</td>
                    <td className="px-4 py-3"><Badge tone={a.action.includes("DELETE") || a.action.includes("FAILED") ? "nok" : a.action.includes("CHANGE") || a.action.includes("OVERRIDE") ? "warn" : "steel"}>{a.action}</Badge></td>
                    <td className="px-4 py-3">{a.entity}</td>
                    <td className="px-4 py-3 text-[11.5px] leading-6 text-ink-600">{a.details}</td>
                    <td className="num px-4 py-3 text-[11px] text-ink-400">{a.oldValue ? `${a.oldValue} ← ${a.newValue}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import { toGregorian } from "jalaali-js";
function isoOf(d: string, hm = "00:00"): string {
  const [jy, jm, jd] = d.split("-").map(Number);
  const g = toGregorian(jy, jm, jd);
  const [h, m] = hm.split(":").map(Number);
  return new Date(g.gy, g.gm - 1, g.gd, h, m).toISOString();
}
