import { useEffect, useMemo, useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Empty, Modal, ResultBadge, SearchInput, StatusBadge, toast } from "../components/ui";
import { can, startControl, useDB } from "../lib/store";
import { byId, fa, faDate, faTime, jAddDays, jToday, normalizeFa, personName } from "../lib/utils";
import type { NavFn } from "./Dashboard";

export default function ControlHome({ nav, startId }: { nav: NavFn; startId?: string }) {
  const db = useDB();
  const [scanOpen, setScanOpen] = useState(false);
  const [scanCode, setScanCode] = useState("");
  const [pickGroup, setPickGroup] = useState<string>("all");
  const [q, setQ] = useState("");
  const today = jToday();

  /* شروع مستقیم از نمای ۳۶۰ تجهیز */
  useEffect(() => {
    if (startId) {
      const res = startControl(startId);
      if ("error" in res) toast(res.error, "err");
      else nav("runner", { id: res.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startId]);

  const drafts = db.controls.filter((c) => (c.status === "draft" || c.status === "inprogress") && c.actualDate >= jAddDaysSafe(-30)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const todayDone = db.controls.filter((c) => c.status === "completed" && c.actualDate === today).sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));

  function jAddDaysSafe(n: number) {
    return jAddDays(today, n);
  }

  const startFor = (equipmentId: string) => {
    if (!can("control.create")) { toast("شما دسترسی ثبت کنترل روزانه ندارید.", "err"); return; }
    const res = startControl(equipmentId);
    if ("error" in res) { toast(res.error, "err"); return; }
    nav("runner", { id: res.id });
  };

  const findEquipment = (code: string) => {
    const n = normalizeFa(code);
    return db.equipment.find((e) => normalizeFa(e.barcode) === n || normalizeFa(e.code) === n || normalizeFa(e.serialNumber) === n);
  };

  const doScan = () => {
    const eq = findEquipment(scanCode);
    if (!eq) { toast(`تجهیزی با بارکد «${scanCode}» پیدا نشد.`, "err"); return; }
    setScanOpen(false); setScanCode("");
    toast(`تجهیز شناسایی شد: ${eq.name}`, "ok");
    startFor(eq.id);
  };

  const filtered = useMemo(() => {
    const n = normalizeFa(q);
    return db.equipment
      .filter((e) => e.status === "active")
      .filter((e) => pickGroup === "all" || e.groupId === pickGroup)
      .filter((e) => !n || normalizeFa(e.name).includes(n) || normalizeFa(e.code).includes(n) || normalizeFa(e.barcode).includes(n) || normalizeFa(e.serialNumber).includes(n));
  }, [db.equipment, q, pickGroup]);

  const lastControl = (eqId: string) => {
    const list = db.controls.filter((c) => c.equipmentId === eqId && c.status === "completed");
    return list.sort((a, b) => b.actualDate.localeCompare(a.actualDate))[0];
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-ink-900">کنترل روزانه</h1>
          <p className="mt-1 text-[13px] text-ink-500">{faDate(today)} — مسیر سریع: اسکن ← تجهیز ← چک‌لیست ← ثبت</p>
        </div>
        <Badge tone="steel"><Icon n="clipboard" className="w-3.5 h-3.5" />{fa(todayDone.length)} کنترل امروز تکمیل شده</Badge>
      </div>

      {/* سه مسیر اصلی */}
      <div className="stagger grid gap-4 lg:grid-cols-3">
        <button onClick={() => setScanOpen(true)}
          className="group relative overflow-hidden rounded-2xl bg-ink-900 p-6 text-start shadow-lg shadow-ink-900/15 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl">
          <div className="grid-dark absolute inset-0" />
          <div className="hazard absolute inset-x-0 bottom-0 h-1.5 opacity-80" />
          <div className="relative">
            <span className="inline-flex rounded-xl bg-brand-500 p-3 text-ink-900 shadow-lg shadow-brand-500/40 transition-transform group-hover:scale-110"><Icon n="scan" className="w-7 h-7" sw={2} /></span>
            <p className="font-display mt-4 text-2xl text-white">اسکن بارکد / QR</p>
            <p className="mt-1 text-[12.5px] leading-6 text-ink-300">با دوربین تبلت اسکن کنید — بلافاصله چک‌لیست تجهیز باز می‌شود. ورود دستی بارکد هم ممکن است.</p>
            <span className="mt-4 inline-flex items-center gap-2 text-[12px] font-bold text-brand-400">شروع اسکن <Icon n="arrowL" className="w-4 h-4 transition-transform group-hover:-translate-x-1" /></span>
          </div>
        </button>

        <button onClick={() => document.getElementById("pick-section")?.scrollIntoView({ behavior: "smooth" })}
          className="group rounded-2xl border-2 border-line bg-card p-6 text-start shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-500/60 hover:shadow-lg">
          <span className="inline-flex rounded-xl bg-steel-50 p-3 text-steel-600 transition-transform group-hover:scale-110"><Icon n="box" className="w-7 h-7" /></span>
          <p className="font-display mt-4 text-2xl text-ink-900">انتخاب تجهیز</p>
          <p className="mt-1 text-[12.5px] leading-6 text-ink-400">بر اساس گروه تجهیز (پرس، ربات، کمپرسور، لیفتراک، موتورخانه) انتخاب کنید.</p>
          <span className="mt-4 inline-flex items-center gap-2 text-[12px] font-bold text-steel-600">انتخاب از فهرست <Icon n="arrowL" className="w-4 h-4 transition-transform group-hover:-translate-x-1" /></span>
        </button>

        <button onClick={() => document.getElementById("search-box")?.scrollIntoView({ behavior: "smooth" })}
          className="group rounded-2xl border-2 border-line bg-card p-6 text-start shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-500/60 hover:shadow-lg">
          <span className="inline-flex rounded-xl bg-ok-50 p-3 text-ok-600 transition-transform group-hover:scale-110"><Icon n="search" className="w-7 h-7" /></span>
          <p className="font-display mt-4 text-2xl text-ink-900">جستجوی تجهیز</p>
          <p className="mt-1 text-[12.5px] leading-6 text-ink-400">نام، کد، بارکد یا شماره سریال — «لیفتراک ۱» و «ليفتراك 1» هر دو پیدا می‌شوند.</p>
          <span className="mt-4 inline-flex items-center gap-2 text-[12px] font-bold text-ok-600">جستجو <Icon n="arrowL" className="w-4 h-4 transition-transform group-hover:-translate-x-1" /></span>
        </button>
      </div>

      {/* پیش‌نویس‌ها و ناتمام‌ها */}
      {drafts.length > 0 && (
        <div className="mt-6 rounded-xl border border-warn-100 bg-warn-50/60 p-4">
          <p className="mb-3 flex items-center gap-2 font-display text-lg text-ink-900"><Icon n="file" className="w-5 h-5 text-warn-500" /> کنترل‌های ناتمام — قابل ادامه (Resume)</p>
          <div className="grid gap-2.5 md:grid-cols-2">
            {drafts.map((c) => {
              const eq = byId(db.equipment, c.equipmentId);
              return (
                <div key={c.id} className="flex items-center gap-3 rounded-lg border border-line bg-card px-4 py-3">
                  <div className="relative h-9 w-9 shrink-0">
                    <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90">
                      <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-ink-100)" strokeWidth="4" />
                      <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-warn-500)" strokeWidth="4" strokeDasharray={`${(c.progress / 100) * 94.2} 94.2`} strokeLinecap="round" />
                    </svg>
                    <span className="num absolute inset-0 flex items-center justify-center text-[9px] font-bold text-ink-700">{fa(c.progress)}٪</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-ink-800">{eq?.name} <span className="num text-[10.5px] font-semibold text-ink-400">{c.controlNo}</span></p>
                    <p className="text-[11px] text-ink-400">{faDate(c.actualDate)} — آخرین ذخیره {faTime(c.updatedAt)}</p>
                  </div>
                  <StatusBadge s={c.status} />
                  {can("control.create") && <Btn variant="warn" className="px-3 py-2 text-[12px]" onClick={() => nav("runner", { id: c.id })}><Icon n="play" className="w-3.5 h-3.5" /> ادامه</Btn>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* انتخاب و جستجو */}
      <div id="pick-section" className="mt-7 scroll-mt-24">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div id="search-box" className="w-full max-w-sm scroll-mt-24"><SearchInput value={q} onChange={setQ} placeholder="جستجوی نام، کد، بارکد، سریال… (فارسی/انگلیسی)" /></div>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setPickGroup("all")} className={`rounded-lg px-3.5 py-2 text-[12px] font-bold transition-all ${pickGroup === "all" ? "bg-ink-900 text-brand-400" : "bg-ink-100/70 text-ink-500 hover:text-ink-800"}`}>همه ({fa(db.equipment.filter((e) => e.status === "active").length)})</button>
            {db.equipGroups.filter((g) => g.status === "active").map((g) => (
              <button key={g.id} onClick={() => setPickGroup(g.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-bold transition-all ${pickGroup === g.id ? "bg-ink-900 text-brand-400" : "bg-ink-100/70 text-ink-500 hover:text-ink-800"}`}>
                <Icon n={g.icon} className="w-4 h-4" /> {g.name} ({fa(db.equipment.filter((e) => e.groupId === g.id && e.status === "active").length)})
              </button>
            ))}
          </div>
        </div>

        {filtered.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((eq, i) => {
              const lc = lastControl(eq.id);
              const g = byId(db.equipGroups, eq.groupId);
              return (
                <div key={eq.id} className="anim-fade-up group flex items-center gap-3.5 rounded-xl border border-line bg-card p-4 shadow-sm transition-all duration-200 hover:border-brand-500/50 hover:shadow-md" style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}>
                  <span className="rounded-xl bg-ink-900 p-2.5 text-brand-400"><Icon n={g?.icon || "box"} className="w-6 h-6" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-ink-900">{eq.name}</p>
                    <p className="num text-[11px] text-ink-400">{eq.code} — {eq.barcode}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px]">
                      {lc ? <>آخرین کنترل: <b className="text-ink-600">{faDate(lc.actualDate)}</b> <ResultBadge r={lc.result} /></> : <span className="text-ink-300">بدون سابقه کنترل</span>}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Btn className="px-3.5 py-2 text-[12px]" onClick={() => startFor(eq.id)} disabled={!can("control.create")} title={can("control.create") ? "شروع کنترل روزانه" : "دسترسی ندارید"}><Icon n="clipboard" className="w-4 h-4" /> کنترل</Btn>
                    <button className="text-[11px] font-bold text-steel-600 hover:underline" onClick={() => nav("eq", { id: eq.id })}>مشاهده ۳۶۰°</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty icon="search" title="تجهیزی پیدا نشد" sub="عبارت دیگری جستجو کنید یا فیلتر گروه را تغییر دهید." />
        )}
      </div>

      {/* تکمیل‌شده‌های امروز */}
      <div className="mt-8">
        <h2 className="font-display mb-3 text-xl text-ink-900">تکمیل‌شده‌های امروز</h2>
        {todayDone.length ? (
          <div className="overflow-hidden rounded-xl border border-line bg-card">
            <table className="w-full text-[12.5px]">
              <thead className="bg-paper text-[11px] text-ink-500">
                <tr>{["شماره", "تجهیز", "شیفت", "بازرس", "نتیجه", "ساعت"].map((h) => <th key={h} className="px-4 py-2.5 text-start font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {todayDone.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-paper/70">
                    <td className="num px-4 py-2.5 font-bold text-steel-600">{c.controlNo}</td>
                    <td className="px-4 py-2.5 font-semibold text-ink-800">{byId(db.equipment, c.equipmentId)?.name}</td>
                    <td className="px-4 py-2.5">{byId(db.shifts, c.shiftId)?.name || "—"}</td>
                    <td className="px-4 py-2.5">{personName(byId(db.persons, c.inspectorId))}</td>
                    <td className="px-4 py-2.5"><ResultBadge r={c.result} /></td>
                    <td className="num px-4 py-2.5 text-ink-500">{faTime(c.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon="clipboard" title="هنوز کنترلی امروز تکمیل نشده است" sub="اولین کنترل روزانه را شروع کنید — نتیجه بلافاصله در داشبورد و گزارش‌ها می‌نشیند." />
        )}
      </div>

      {/* مودال اسکن */}
      <Modal open={scanOpen} onClose={() => setScanOpen(false)} title="اسکن بارکد / QR تجهیز" w="max-w-md"
        footer={<>
          <Btn onClick={doScan} disabled={!scanCode.trim()}><Icon n="check" className="w-4.5 h-4.5" /> شناسایی تجهیز</Btn>
          <Btn variant="ghost" onClick={() => setScanOpen(false)}>انصراف</Btn>
        </>}>
        <div className="relative mx-auto mb-5 h-44 w-44 overflow-hidden rounded-2xl border-2 border-ink-800 bg-ink-900">
          <div className="grid-dark absolute inset-0" />
          {["top-3 right-3 border-t-4 border-r-4", "top-3 left-3 border-t-4 border-l-4", "bottom-3 right-3 border-b-4 border-r-4", "bottom-3 left-3 border-b-4 border-l-4"].map((c) => (
            <span key={c} className={`absolute h-7 w-7 rounded-sm border-brand-500 ${c}`} />
          ))}
          <div className="scanline" />
          <div className="absolute inset-0 flex items-center justify-center text-ink-500"><Icon n="qr" className="w-14 h-14 opacity-40" /></div>
        </div>
        <p className="mb-2 text-center text-[12px] font-semibold text-ink-500">بارکد را مقابل دوربین بگیرید — یا کد را دستی وارد کنید:</p>
        <input autoFocus value={scanCode} onChange={(e) => setScanCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doScan()}
          placeholder="مثلاً NIPCO-EQ-103" dir="ltr"
          className="num w-full rounded-lg border border-linedark bg-white px-4 py-3 text-center text-[15px] font-bold tracking-wider focus:border-brand-500" />
        <p className="mt-3 text-center text-[10.5px] text-ink-400">بعد از شناسایی، مستقیماً صفحه کنترل روزانه همان تجهیز باز می‌شود.</p>
      </Modal>
    </div>
  );
}
