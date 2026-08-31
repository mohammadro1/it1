import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, CritBadge, Empty, Field, Input, Modal, ResultBadge, SearchInput, Select, StatusBadge, Tabs, Textarea, Toggle, toast } from "../components/ui";
import { HBars, Spark } from "../components/charts";
import { addEntity, audit, can, updateEntity, toggleEntityStatus, useDB } from "../lib/store";
import { byId, cx, fa, faDate, faDateSlash, faDateTime, jToday, normalizeFa, nowISO, personName, uid } from "../lib/utils";
import type { Equipment } from "../lib/types";
import type { NavFn } from "./Dashboard";

/* بارکد تزئینی اما مشتق‌شده از کد واقعی تجهیز */
export function BarcodeSvg({ code, h = 44 }: { code: string; h?: number }) {
  const bars = useMemo(() => {
    const out: { x: number; w: number }[] = [];
    let x = 2;
    for (const ch of code + code) {
      const n = ch.charCodeAt(0);
      out.push({ x, w: (n % 3) + 1 }); x += (n % 3) + 2;
      out.push({ x, w: 1 }); x += 2;
    }
    return { out, w: x + 2 };
  }, [code]);
  return (
    <svg viewBox={`0 0 ${bars.w} ${h}`} className="h-full w-full" preserveAspectRatio="none" style={{ height: h }}>
      <rect width={bars.w} height={h} fill="white" />
      {bars.out.map((b, i) => <rect key={i} x={b.x} y="2" width={b.w} height={h - 14} fill="#14171d" />)}
      <text x={bars.w / 2} y={h - 2} textAnchor="middle" fontSize="7" fill="#14171d" fontFamily="monospace">{code}</text>
    </svg>
  );
}

export function QrImg({ text, size = 120 }: { text: string; size?: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => { QRCode.toDataURL(text, { width: 260, margin: 1, color: { dark: "#14171d", light: "#ffffff" } }).then(setUrl).catch(() => setUrl("")); }, [text]);
  return url ? <img src={url} alt={`QR ${text}`} width={size} height={size} className="rounded-lg border border-line bg-white p-1.5" /> : <span className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-linedark text-ink-300"><Icon n="qr" className="w-6 h-6" /></span>;
}

/* ---------------- فهرست تجهیزات ---------------- */
export function EquipmentList({ nav }: { nav: NavFn }) {
  const db = useDB();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("all");
  const [edit, setEdit] = useState<Equipment | "new" | null>(null);

  const list = useMemo(() => {
    const n = normalizeFa(q);
    return db.equipment
      .filter((e) => group === "all" || e.groupId === group)
      .filter((e) => !n || [e.name, e.code, e.barcode, e.serialNumber, e.manufacturer].some((s) => normalizeFa(s).includes(n)));
  }, [db.equipment, q, group]);

  const nokCount = (eqId: string) => db.problems.filter((p) => p.equipmentId === eqId && p.status !== "resolved").length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-ink-900">تجهیزات</h1>
          <p className="mt-1 text-[13px] text-ink-500">{fa(db.equipment.length)} تجهیز — همه Dynamic و قابل مدیریت بدون تغییر کد</p>
        </div>
        {can("equipment.manage") && <Btn onClick={() => setEdit("new")}><Icon n="plus" className="w-4.5 h-4.5" /> تجهیز جدید</Btn>}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-sm"><SearchInput value={q} onChange={setQ} placeholder="نام، کد، بارکد، سریال، سازنده…" /></div>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setGroup("all")} className={cx("rounded-lg px-3.5 py-2 text-[12px] font-bold transition-all", group === "all" ? "bg-ink-900 text-brand-400" : "bg-ink-100/70 text-ink-500 hover:text-ink-800")}>همه</button>
          {db.equipGroups.map((g) => (
            <button key={g.id} onClick={() => setGroup(g.id)} className={cx("flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-bold transition-all", group === g.id ? "bg-ink-900 text-brand-400" : "bg-ink-100/70 text-ink-500 hover:text-ink-800")}>
              <Icon n={g.icon} className="w-4 h-4" />{g.name}
            </button>
          ))}
        </div>
      </div>

      {list.length ? (
        <div className="overflow-hidden rounded-xl border border-line bg-card">
          <table className="w-full text-[12.5px]">
            <thead className="bg-paper text-[11px] text-ink-500">
              <tr>{["تجهیز", "کد / بارکد", "گروه", "واحد", "اهمیت", "چک‌لیست", "Meter", "مشکلات باز", "وضعیت", ""].map((h, i) => <th key={i} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((e) => (
                <tr key={e.id} className="group transition-colors hover:bg-paper/70">
                  <td className="px-4 py-3">
                    <button className="flex items-center gap-2.5 text-start" onClick={() => nav("eq", { id: e.id })}>
                      <span className="rounded-lg bg-ink-900 p-2 text-brand-400"><Icon n={byId(db.equipGroups, e.groupId)?.icon || "box"} className="w-4.5 h-4.5" /></span>
                      <span><span className="block font-bold text-ink-900 group-hover:text-brand-700">{e.name}</span>
                        <span className="block text-[10.5px] text-ink-400">{e.manufacturer} {e.model}</span></span>
                    </button>
                  </td>
                  <td className="num px-4 py-3 text-[11px] text-ink-500">{e.code}<br />{e.barcode}</td>
                  <td className="px-4 py-3">{byId(db.equipGroups, e.groupId)?.name}</td>
                  <td className="px-4 py-3">{byId(db.units, e.unitId)?.name || "—"}</td>
                  <td className="px-4 py-3"><CritBadge c={e.criticality} /></td>
                  <td className="px-4 py-3">{e.checklistId ? <Badge tone="steel">{byId(db.checklists, e.checklistId)?.code}</Badge> : <Badge tone="warn">ندارد</Badge>}</td>
                  <td className="num px-4 py-3">{e.meterEnabled ? <span className="font-bold text-steel-600">{fa(e.meterHours)} {e.meterUnit}</span> : <span className="text-ink-300">—</span>}</td>
                  <td className="px-4 py-3">{nokCount(e.id) ? <Badge tone="nok">{fa(nokCount(e.id))}</Badge> : <Badge tone="ok">۰</Badge>}</td>
                  <td className="px-4 py-3"><StatusBadge s={e.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button title="مشاهده ۳۶۰" className="rounded-lg p-2 text-steel-600 hover:bg-steel-50" onClick={() => nav("eq", { id: e.id })}><Icon n="eye" className="w-4 h-4" /></button>
                      {can("equipment.manage") && <button title="ویرایش" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100" onClick={() => setEdit(e)}><Icon n="pencil" className="w-4 h-4" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty icon="box" title="تجهیزی یافت نشد" sub="فیلتر را تغییر دهید یا تجهیز جدید بسازید." />}

      {edit && <EquipForm initial={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

/* ---------------- فرم تجهیز ---------------- */
function EquipForm({ initial, onClose }: { initial: Equipment | null; onClose: () => void }) {
  const db = useDB();
  const [f, setF] = useState<Equipment>(initial ? { ...initial } : {
    id: uid(), code: `EQ-${101 + db.equipment.length}`, name: "", serialNumber: "", assetNumber: "", manufacturer: "", model: "", capacity: "",
    unitId: db.units[0]?.id ?? null, location: "", groupId: db.equipGroups[0].id, typeId: db.equipTypes[0].id, criticality: "medium",
    status: "active", installDate: jToday(), barcode: `NIPCO-EQ-${101 + db.equipment.length}`, meterEnabled: false, meterUnit: "ساعت",
    meterHours: 0, checklistId: null, description: "", createdAt: nowISO(), createdBy: "me",
  });
  const set = (k: keyof Equipment, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const [err, setErr] = useState("");

  const save = () => {
    if (!f.name.trim()) { setErr("نام تجهیز الزامی است."); return; }
    if (db.equipment.some((e) => e.id !== f.id && normalizeFa(e.code) === normalizeFa(f.code))) { setErr("کد تجهیز تکراری است."); return; }
    if (db.equipment.some((e) => e.id !== f.id && normalizeFa(e.barcode) === normalizeFa(f.barcode))) { setErr("بارکد تکراری است."); return; }
    if (initial) {
      updateEntity("equipment", f.id, f, `تجهیز «${f.name}»`);
      toast("تجهیز ویرایش شد.", "ok");
    } else {
      addEntity("equipment", f, `تجهیز «${f.name}»`);
      toast(`تجهیز «${f.name}» ایجاد شد — QR و بارکد آماده‌اند.`, "ok");
    }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش ${initial.name}` : "تجهیز جدید"} w="max-w-2xl"
      footer={<><Btn onClick={save}><Icon n="check" className="w-4 h-4" /> ذخیره</Btn><Btn variant="ghost" onClick={onClose}>انصراف</Btn>
        <span className="ms-auto flex items-center gap-2 text-[11px] text-ink-400">پیش‌نمایش QR: <QrImg text={f.barcode} size={52} /></span></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام تجهیز" required className="sm:col-span-2"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="مثلاً پرس 1500 تن" /></Field>
        <Field label="کد تجهیز" required><Input value={f.code} onChange={(e) => set("code", e.target.value)} dir="ltr" /></Field>
        <Field label="بارکد" required hint="برای اسکن با تبلت"><Input value={f.barcode} onChange={(e) => set("barcode", e.target.value)} dir="ltr" /></Field>
        <Field label="گروه تجهیز"><Select value={f.groupId} onChange={(e) => set("groupId", e.target.value)}>{db.equipGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        <Field label="نوع تجهیز"><Select value={f.typeId} onChange={(e) => set("typeId", e.target.value)}>{db.equipTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="واحد سازمانی"><Select value={f.unitId || ""} onChange={(e) => set("unitId", e.target.value || null)}><option value="">—</option>{db.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        <Field label="محل"><Input value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="سالن ۲ — خط پرس" /></Field>
        <Field label="سازنده"><Input value={f.manufacturer} onChange={(e) => set("manufacturer", e.target.value)} /></Field>
        <Field label="مدل"><Input value={f.model} onChange={(e) => set("model", e.target.value)} /></Field>
        <Field label="ظرفیت"><Input value={f.capacity} onChange={(e) => set("capacity", e.target.value)} /></Field>
        <Field label="شماره سریال"><Input value={f.serialNumber} onChange={(e) => set("serialNumber", e.target.value)} dir="ltr" /></Field>
        <Field label="اهمیت (Criticality)"><Select value={f.criticality} onChange={(e) => set("criticality", e.target.value)}>{["low", "medium", "high", "critical"].map((c) => <option key={c} value={c}>{{ low: "کم", medium: "متوسط", high: "زیاد", critical: "بحرانی" }[c as "low"]}</option>)}</Select></Field>
        <Field label="چک‌لیست کنترل روزانه" hint="بدون چک‌لیست، کنترل روزانه شروع نمی‌شود">
          <Select value={f.checklistId || ""} onChange={(e) => set("checklistId", e.target.value || null)}><option value="">بدون چک‌لیست</option>{db.checklists.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
        <Field label="تاریخ نصب"><Input value={f.installDate} onChange={(e) => set("installDate", e.target.value)} dir="ltr" placeholder="1400/03/15" /></Field>
        <Field label="وضعیت"><Select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="active">فعال</option><option value="inactive">غیرفعال</option><option value="maintenance">توقف تعمیراتی</option></Select></Field>
        <div className="sm:col-span-2 flex items-center gap-6 rounded-xl border border-line bg-paper/60 px-4 py-3">
          <Toggle checked={f.meterEnabled} onChange={(v) => set("meterEnabled", v)} label="دارای ساعت کارکرد (Meter)" />
          {f.meterEnabled && <>
            <Field label="واحد Meter" className="w-32"><Input value={f.meterUnit} onChange={(e) => set("meterUnit", e.target.value)} /></Field>
            <Field label="کارکرد فعلی" className="w-36"><Input value={f.meterHours} onChange={(e) => set("meterHours", Number(e.target.value) || 0)} className="num" /></Field>
          </>}
        </div>
        <Field label="توضیحات" className="sm:col-span-2"><Textarea value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
        {err && <p className="sm:col-span-2 rounded-lg bg-nok-50 px-3.5 py-2.5 text-[12.5px] font-bold text-nok-600">{err}</p>}
      </div>
    </Modal>
  );
}

/* ---------------- نمای ۳۶۰ تجهیز ---------------- */
export function Equipment360({ id, nav }: { id: string; nav: NavFn }) {
  const db = useDB();
  const eq = byId(db.equipment, id);
  const [tab, setTab] = useState("controls");
  if (!eq) return <Empty icon="box" title="تجهیز پیدا نشد" />;

  const controls = db.controls.filter((c) => c.equipmentId === id && c.status !== "cancelled").sort((a, b) => b.actualDate.localeCompare(a.actualDate));
  const completed = controls.filter((c) => c.status === "completed");
  const problems = db.problems.filter((p) => p.equipmentId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const okN = completed.filter((c) => c.result === "ok").length;
  const nokN = completed.filter((c) => c.result === "nok").length;
  const meterSeries = completed.filter((c) => c.meterCurrent != null).sort((a, b) => a.actualDate.localeCompare(b.actualDate)).map((c) => c.meterCurrent!);
  const g = byId(db.equipGroups, eq.groupId);

  return (
    <div>
      <button onClick={() => nav("equipment")} className="mb-4 flex items-center gap-2 text-[12.5px] font-bold text-steel-600 hover:underline"><Icon n="arrowR" className="w-4 h-4" /> بازگشت به فهرست تجهیزات</button>

      {/* سربرگ تجهیز */}
      <div className="relative mb-6 overflow-hidden rounded-2xl bg-ink-900 p-6">
        <div className="grid-dark absolute inset-0" />
        <div className="hazard absolute inset-x-0 top-0 h-2" />
        <div className="relative flex flex-wrap items-center gap-6">
          <span className="rounded-2xl bg-ink-800 p-4 text-brand-400"><Icon n={g?.icon || "box"} className="w-12 h-12" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-[28px] text-white">{eq.name}</h1>
              <StatusBadge s={eq.status} /><CritBadge c={eq.criticality} />
            </div>
            <p className="num mt-1 text-[12px] text-ink-400">{eq.code} — {eq.barcode} — {eq.manufacturer} {eq.model} — {eq.capacity}</p>
            <p className="mt-1 text-[12px] text-ink-300">{byId(db.units, eq.unitId)?.name} — {eq.location || "—"} — نصب: {eq.installDate}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-center"><QrImg text={eq.barcode} size={96} /><p className="num mt-1 text-[10px] font-bold text-ink-400">QR / بارکد تجهیز</p></div>
            <div className="w-40"><div className="rounded-lg border border-line bg-white p-2"><BarcodeSvg code={eq.barcode} h={54} /></div>
              {can("control.create") && <Btn className="mt-2.5 w-full py-2 text-[12px]" onClick={() => nav("control", { start: eq.id })}><Icon n="clipboard" className="w-4 h-4" /> کنترل روزانه</Btn>}
            </div>
          </div>
        </div>
      </div>

      {/* KPI تجهیز */}
      <div className="stagger mb-6 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <div className="rounded-xl border border-line bg-card p-4"><p className="text-[11.5px] font-bold text-ink-400">کل کنترل‌ها</p><p className="num font-display mt-1 text-[26px] text-ink-900">{fa(controls.length)}</p></div>
        <div className="rounded-xl border border-line bg-card p-4"><p className="text-[11.5px] font-bold text-ink-400">سالم (OK)</p><p className="num font-display mt-1 text-[26px] text-ok-600">{fa(okN)}</p></div>
        <div className="rounded-xl border border-line bg-card p-4"><p className="text-[11.5px] font-bold text-ink-400">دارای مشکل (NOK)</p><p className="num font-display mt-1 text-[26px] text-nok-600">{fa(nokN)}</p></div>
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-[11.5px] font-bold text-ink-400">{eq.meterEnabled ? `ساعت کارکرد (${eq.meterUnit})` : "آخرین کنترل"}</p>
          {eq.meterEnabled ? <><p className="num font-display mt-1 text-[26px] text-steel-600">{fa(eq.meterHours)}</p><Spark points={meterSeries.length ? meterSeries : [eq.meterHours - 10, eq.meterHours]} /></>
            : <p className="num font-display mt-1 text-[26px] text-ink-900">{faDateSlash(controls[0]?.actualDate)}</p>}
        </div>
      </div>

      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "controls", label: "تاریخچه کنترل", icon: "history", badge: controls.length },
        { id: "problems", label: "مشکلات (NOK)", icon: "wrench", badge: problems.filter((p) => p.status !== "resolved").length },
        { id: "info", label: "مشخصات و اسناد", icon: "file" },
      ]} />

      <div className="mt-4">
        {tab === "controls" && (
          completed.length ? (
            <div className="overflow-hidden rounded-xl border border-line bg-card">
              <table className="w-full text-[12.5px]">
                <thead className="bg-paper text-[11px] text-ink-500">
                  <tr>{["شماره", "تاریخ واقعی", "شیفت", "بازرس", "چک‌لیست", "نتیجه", "ساعت کارکرد", "ثبت در سیستم"].map((h) => <th key={h} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {completed.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-paper/70">
                      <td className="num px-4 py-3 font-bold text-steel-600">{c.controlNo}</td>
                      <td className="px-4 py-3 font-semibold text-ink-800">{faDate(c.actualDate)}</td>
                      <td className="px-4 py-3">{byId(db.shifts, c.shiftId)?.name || "—"}</td>
                      <td className="px-4 py-3">{personName(byId(db.persons, c.inspectorId))}</td>
                      <td className="px-4 py-3">{byId(db.checklists, c.checklistId)?.name}</td>
                      <td className="px-4 py-3"><ResultBadge r={c.result} /></td>
                      <td className="num px-4 py-3">{c.meterCurrent != null ? `${fa(c.meterPrev ?? 0)} ← ${fa(c.meterCurrent)} (${fa((c.meterCurrent ?? 0) - (c.meterPrev ?? 0))}+)` : "—"}</td>
                      <td className="num px-4 py-3 text-[11px] text-ink-400">{faDateTime(c.completedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Card><Empty icon="history" title="هنوز کنترلی برای این تجهیز ثبت نشده است" sub="از دکمه «کنترل روزانه» در بالای صفحه شروع کنید." /></Card>
        )}

        {tab === "problems" && (
          problems.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {problems.map((p) => {
                const pr = byId(db.priorities, p.priorityId);
                return (
                  <div key={p.id} className="rounded-xl border border-line bg-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={pr?.level === 4 ? "nok" : pr?.level === 3 ? "warn" : "steel"}>{pr?.name}</Badge>
                      <StatusBadge s={p.status === "inprogress" ? "inprogress_p" : p.status} />
                    </div>
                    <p className="mt-2.5 text-[13px] font-bold text-ink-900">{p.itemTitle}</p>
                    <p className="mt-1 text-[12.5px] leading-6 text-ink-500">{p.description}</p>
                    <p className="num mt-2 text-[11px] text-ink-400">{p.code} — {faDate(p.actualDate)} — {byId(db.failureLocations, p.failureLocationId)?.name || "بدون محل خرابی"}</p>
                  </div>
                );
              })}
            </div>
          ) : <Card><Empty icon="check" title="مشکلی برای این تجهیز ثبت نشده" sub="همه کنترل‌ها تاکنون سالم (OK) بوده‌اند." /></Card>
        )}

        {tab === "info" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="مشخصات فنی">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
                {[["کد تجهیز", eq.code], ["بارکد", eq.barcode], ["سریال", eq.serialNumber], ["دارایی", eq.assetNumber], ["سازنده", eq.manufacturer], ["مدل", eq.model], ["ظرفیت", eq.capacity], ["گروه", g?.name || "—"], ["نوع", byId(db.equipTypes, eq.typeId)?.name], ["واحد", byId(db.units, eq.unitId)?.name || "—"], ["محل", eq.location || "—"], ["چک‌لیست", eq.checklistId ? byId(db.checklists, eq.checklistId)?.name || "" : "تعیین نشده"]].map(([k, v]) => (
                  <div key={k as string} className="border-b border-dashed border-line pb-2"><dt className="text-[11px] font-bold text-ink-400">{k}</dt><dd className="num mt-0.5 font-semibold text-ink-800">{v || "—"}</dd></div>
                ))}
              </dl>
            </Card>
            <Card title="شناسه‌های اسکن">
              <div className="flex items-center gap-5">
                <QrImg text={eq.barcode} size={130} />
                <div className="flex-1"><BarcodeSvg code={eq.barcode} h={64} /></div>
              </div>
              <p className="mt-3 text-[11.5px] leading-6 text-ink-400">این QR را چاپ و روی بدنه تجهیز نصب کنید — با اسکن توسط تبلت، کنترل روزانه همین تجهیز باز می‌شود.</p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
