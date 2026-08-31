import { useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, Empty, Modal, PageHead, SearchInput, Select, StatusBadge, Tabs, toast } from "../components/ui";
import { audit, can, mutate, useDB } from "../lib/store";
import { byId, cx, fa, faDate, faDateTime, normalizeFa, nowISO, personName } from "../lib/utils";
import type { Problem } from "../lib/types";
import type { NavFn } from "./Dashboard";

export default function Problems({ nav }: { nav: NavFn }) {
  const db = useDB();
  const [tab, setTab] = useState("problems");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<Problem | null>(null);

  const openCount = db.problems.filter((p) => p.status === "open").length;

  const list = db.problems
    .filter((p) => status === "all" || p.status === status)
    .filter((p) => priority === "all" || p.priorityId === priority)
    .filter((p) => {
      if (!q) return true;
      const eq = byId(db.equipment, p.equipmentId);
      const n = normalizeFa(q);
      return [p.code, p.description, p.itemTitle, eq?.name || ""].some((s) => normalizeFa(s).includes(n));
    })
    .sort((a, b) => (byId(db.priorities, b.priorityId)?.level ?? 0) - (byId(db.priorities, a.priorityId)?.level ?? 0) || b.createdAt.localeCompare(a.createdAt));

  const setStatusOf = (p: Problem, next: Problem["status"]) => {
    if (!can("problems.manage")) { toast("دسترسی رسیدگی به مشکلات ندارید.", "err"); return; }
    mutate((d) => {
      const x = byId(d.problems, p.id)!;
      x.status = next;
      if (next === "resolved") x.resolvedAt = nowISO();
      if (next !== "resolved" && x.mrId) { const mr = byId(d.requests, x.mrId); if (mr && next === "inprogress") mr.status = "assigned"; }
    });
    audit("STATUS_CHANGE", "Problem", p.id, `تغییر وضعیت مشکل ${p.code} ← ${next === "resolved" ? "رفع شده" : next === "inprogress" ? "در حال رسیدگی" : "باز"}`);
    toast("وضعیت مشکل به‌روز شد.", "ok");
  };

  return (
    <div>
      <PageHead title="مسائل و درخواست‌های رسیدگی" sub="هر NOK یک رکورد مشکل می‌سازد — درخواست رسیدگی طبق Business Rule" />
      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "problems", label: "مشکلات (NOK)", icon: "wrench", badge: openCount },
        { id: "requests", label: "درخواست‌های رسیدگی", icon: "send", badge: db.requests.filter((r) => r.status !== "closed").length },
      ]} />

      {tab === "problems" && (
        <>
          <div className="my-4 flex flex-wrap items-center gap-3">
            <div className="w-full max-w-xs"><SearchInput value={q} onChange={setQ} placeholder="کد مشکل، تجهیز، شرح…" /></div>
            <Select className="w-auto min-w-[140px]" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">همه وضعیت‌ها</option><option value="open">باز</option><option value="inprogress">در حال رسیدگی</option><option value="resolved">رفع شده</option>
            </Select>
            <Select className="w-auto min-w-[140px]" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="all">همه اولویت‌ها</option>{db.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>

          {list.length ? (
            <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {list.map((p, i) => {
                const pr = byId(db.priorities, p.priorityId);
                const eq = byId(db.equipment, p.equipmentId);
                return (
                  <div key={p.id} className={cx("anim-fade-up group relative overflow-hidden rounded-xl border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg", pr?.level === 4 ? "border-nok-100" : "border-line")} style={{ animationDelay: `${Math.min(i * 40, 300)}ms` }}>
                    {pr?.level === 4 && <div className="hazard absolute inset-x-0 top-0 h-1" />}
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <Badge tone={pr?.level === 4 ? "nok" : pr?.level === 3 ? "warn" : "steel"}>{pr?.name}</Badge>
                        <span className="num text-[11.5px] font-bold text-steel-600">{p.code}</span>
                      </span>
                      <StatusBadge s={p.status === "inprogress" ? "inprogress_p" : p.status} />
                    </div>
                    <button className="mt-3 block text-start" onClick={() => setView(p)}>
                      <p className="text-[14px] font-extrabold text-ink-900 group-hover:text-brand-700">{eq?.name}</p>
                      <p className="text-[12px] font-semibold text-ink-600">{p.itemTitle}</p>
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-6 text-ink-400">{p.description}</p>
                    </button>
                    {p.photo && <img src={p.photo} alt="عکس مشکل" className="mt-2.5 h-16 w-16 rounded-lg border border-line object-cover" />}
                    <p className="num mt-3 text-[10.5px] text-ink-400">{faDate(p.actualDate)} — {byId(db.shifts, p.shiftId)?.name || "—"} — {personName(byId(db.persons, p.personId))}</p>
                    {can("problems.manage") && p.status !== "resolved" && (
                      <div className="mt-3 flex gap-2 border-t border-dashed border-line pt-3">
                        {p.status === "open" && <Btn variant="warn" className="flex-1 py-2 text-[12px]" onClick={() => setStatusOf(p, "inprogress")}><Icon n="wrench" className="w-4 h-4" /> شروع رسیدگی</Btn>}
                        <Btn variant="ok" className="flex-1 py-2 text-[12px]" onClick={() => setStatusOf(p, "resolved")}><Icon n="check" className="w-4 h-4" /> رفع شد</Btn>
                      </div>
                    )}
                    <button className="absolute bottom-4 left-4 text-[11px] font-bold text-steel-600 opacity-0 transition-opacity hover:underline group-hover:opacity-100" onClick={() => nav("eq", { id: p.equipmentId })}>تجهیز ←</button>
                  </div>
                );
              })}
            </div>
          ) : <Card><Empty icon="check" title="مشکلی با این فیلترها نیست" sub="همه مشکلات رسیدگی شده‌اند یا هنوز NOK ثبت نشده است." /></Card>}
        </>
      )}

      {tab === "requests" && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[720px] text-[12.5px]">
            <thead className="bg-paper text-[11px] text-ink-500">
              <tr>{["شماره", "تاریخ", "تجهیز", "اولویت", "مشکلات", "درخواست‌کننده", "وضعیت"].map((h) => <th key={h} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {db.requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-paper/70">
                  <td className="num px-4 py-3 font-bold text-steel-600">{r.code}</td>
                  <td className="px-4 py-3">{faDate(r.actualDate)}</td>
                  <td className="px-4 py-3 font-semibold text-ink-900">{byId(db.equipment, r.equipmentId)?.name}</td>
                  <td className="px-4 py-3"><Badge tone={byId(db.priorities, r.priorityId)?.level === 4 ? "nok" : "warn"}>{byId(db.priorities, r.priorityId)?.name}</Badge></td>
                  <td className="num px-4 py-3">{r.problemIds.map((pid) => byId(db.problems, pid)?.code).filter(Boolean).join("، ")}</td>
                  <td className="px-4 py-3">{byId(db.users, r.requesterId)?.username}</td>
                  <td className="px-4 py-3"><StatusBadge s={r.status} /></td>
                </tr>
              ))}
              {!db.requests.length && <tr><td colSpan={7}><Empty icon="send" title="درخواست رسیدگی وجود ندارد" sub={db.rules.autoMaintenanceRequest ? "با ثبت NOK با اولویت، درخواست به‌صورت خودکار ایجاد می‌شود." : "Business Rule ایجاد خودکار درخواست رسیدگی خاموش است — از داده‌های پایه فعال کنید."} /></td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* جزئیات مشکل */}
      <Modal open={!!view} onClose={() => setView(null)} title={view ? `مشکل ${view.code}` : ""} w="max-w-lg"
        footer={view && can("problems.manage") && view.status !== "resolved" ? <>
          {view.status === "open" && <Btn variant="warn" onClick={() => { setStatusOf(view, "inprogress"); setView(null); }}>شروع رسیدگی</Btn>}
          <Btn variant="ok" onClick={() => { setStatusOf(view, "resolved"); setView(null); }}><Icon n="check" className="w-4 h-4" /> مشکل رفع شد</Btn>
        </> : undefined}>
        {view && (() => {
          const eq = byId(db.equipment, view.equipmentId);
          const ctl = byId(db.controls, view.controlId);
          return (
            <div className="space-y-4">
              {view.photo && <img src={view.photo} alt="عکس مشکل" className="w-full rounded-xl border border-line object-cover" />}
              <div className="grid grid-cols-2 gap-x-5 gap-y-3 text-[13px]">
                {[["تجهیز", eq?.name || "—"], ["آیتم چک‌لیست", view.itemTitle], ["تاریخ واقعی", faDate(view.actualDate)], ["شیفت", byId(db.shifts, view.shiftId)?.name || "—"], ["ثبت‌کننده", personName(byId(db.persons, view.personId))], ["محل خرابی", byId(db.failureLocations, view.failureLocationId)?.name || "—"], ["اولویت", byId(db.priorities, view.priorityId)?.name || "—"], ["مرجع کنترل", ctl?.controlNo || "—"]].map(([k, v]) => (
                  <div key={k} className="border-b border-dashed border-line pb-2"><p className="text-[10.5px] font-bold text-ink-400">{k}</p><p className="mt-0.5 font-semibold text-ink-800">{v}</p></div>
                ))}
              </div>
              <div className="rounded-xl bg-paper p-3.5"><p className="text-[10.5px] font-bold text-ink-400">شرح مشکل</p><p className="mt-1 text-[13px] leading-7 text-ink-700">{view.description}</p></div>
              {view.mrId && <p className="flex items-center gap-2 rounded-lg bg-brand-500/10 px-3.5 py-2.5 text-[12px] font-bold text-brand-700"><Icon n="send" className="w-4 h-4" /> درخواست رسیدگی {byId(db.requests, view.mrId)?.code} ایجاد شده — ثبت {faDateTime(view.createdAt)}</p>}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
