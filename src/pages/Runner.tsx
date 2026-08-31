import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../components/icons";
import { AutoSaveChip, Badge, Btn, Card, Confirm, DatePicker, Field, Input, Modal, PhotoInput, PinPad, ResultBadge, Select, SignaturePad, StatusBadge, Textarea, toast } from "../components/ui";
import { audit, can, cancelControl, changeActualDate, completeControl, identifyPerson, isNokResp, numericStatusOf, saveControlDraft, useDB } from "../lib/store";
import { byId, cx, fa, faDate, faTime, normalizeFa, nowHM, personName, toEnDigits } from "../lib/utils";
import type { DailyControl, Resp } from "../lib/types";
import type { NavFn } from "./Dashboard";

export default function Runner({ id, nav }: { id: string; nav: NavFn }) {
  const db = useDB();
  const stored = byId(db.controls, id);
  const [ctl, setCtl] = useState<DailyControl | null>(stored ? { ...stored, responses: { ...stored.responses } } : null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSave, setLastSave] = useState("");
  const [idModal, setIdModal] = useState(false);
  const [idPerson, setIdPerson] = useState("");
  const [dateModal, setDateModal] = useState<{ date: string } | null>(null);
  const [dateReason, setDateReason] = useState("");
  const [cancelModal, setCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [meterOverride, setMeterOverride] = useState(false);
  const [meterReason, setMeterReason] = useState("");
  const [done, setDone] = useState<null | { nok: number; ok: number; problems: string[]; mrId?: string }>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const timer = useRef<number | null>(null);
  const first = useRef(true);

  const eq = ctl ? byId(db.equipment, ctl.equipmentId) : undefined;
  const cl = ctl ? byId(db.checklists, ctl.checklistId) : undefined;

  const ctlRef = useRef<DailyControl | null>(null);
  ctlRef.current = ctl;

  /* ---------- Auto Save (Draft) ---------- */
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!ctl || done) return;
    setSaveState("saving");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      saveControlDraft(ctl);
      setSaveState("saved");
      setLastSave(nowHM());
    }, 800);
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [ctl]);

  /* ذخیره فوری هنگام بستن مرورگر / خاموش شدن تبلت / خروج ناگهانی */
  useEffect(() => {
    const flush = () => {
      const c = ctlRef.current;
      if (c && c.status !== "completed" && c.status !== "cancelled") saveControlDraft(c);
    };
    const onHide = () => { if (document.hidden) flush(); };
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => { window.removeEventListener("beforeunload", flush); document.removeEventListener("visibilitychange", onHide); };
  }, []);

  const answered = useMemo(() => {
    if (!ctl || !cl) return 0;
    return cl.items.filter((it) => ctl.responses[it.id]?.value).length;
  }, [ctl, cl]);

  if (!stored && !done) {
    return (
      <Card>
        <div className="py-10 text-center">
          <p className="font-display text-xl text-ink-700">رکورد کنترل پیدا نشد.</p>
          <Btn className="mt-4" onClick={() => nav("control")}><Icon n="arrowR" className="w-4 h-4" /> بازگشت به کنترل روزانه</Btn>
        </div>
      </Card>
    );
  }

  if (done && ctl) {
    return <DoneScreen ctl={ctl} done={done} nav={nav} />;
  }

  if (!ctl || !eq || !cl) return null;
  const progress = Math.round((answered / Math.max(1, cl.items.length)) * 100);

  const setResp = (itemId: string, patch: Partial<Resp>) => {
    setErrors([]);
    setCtl((c) => {
      if (!c) return c;
      const prev = c.responses[itemId] || { value: "", answeredAt: "" };
      const next: Resp = { ...prev, ...patch, answeredAt: new Date().toISOString() };
      const status = c.status === "draft" ? "inprogress" : c.status;
      return { ...c, status, responses: { ...c.responses, [itemId]: next } };
    });
  };

  const nokCount = cl.items.filter((it) => isNokResp(ctl.responses[it.id])).length;

  const tryComplete = () => {
    if (!can("control.complete")) { toast("شما دسترسی تکمیل کنترل ندارید.", "err"); return; }
    const payload = { ...ctl, progress: 100 };
    const res = completeControl(payload);
    if (!res.ok) {
      setErrors(res.errors);
      toast("تکمیل کنترل انجام نشد — موارد الزامی را بررسی کنید.", "err");
      return;
    }
    const okCount = cl.items.length - res.problemIds.filter((p) => p).length;
    setDone({ ok: okCount, nok: res.problemIds.length, problems: res.problemIds, mrId: res.mrId });
    toast("کنترل روزانه با موفقیت تکمیل و در دیتابیس ثبت شد.", "ok");
  };

  const onDatePick = (d: string) => {
    if (d === ctl.actualDate) return;
    setDateModal({ date: d });
  };
  const confirmDate = () => {
    if (!dateModal) return;
    changeActualDate(ctl.id, dateModal.date, dateReason);
    setCtl((c) => (c ? { ...c, actualDate: dateModal.date } : c));
    setDateModal(null); setDateReason("");
    toast("تاریخ واقعی تغییر کرد — تغییر همراه با دلیل در Audit ثبت شد.", "ok");
  };

  const meterInvalid = ctl.meterCurrent != null && ctl.meterPrev != null && ctl.meterCurrent < ctl.meterPrev;

  return (
    <div className="mx-auto max-w-5xl">
      {/* هدر */}
      <div className="relative mb-5 overflow-hidden rounded-2xl bg-ink-900 p-5 sm:p-6">
        <div className="grid-dark absolute inset-0" />
        <div className="hazard absolute inset-y-0 left-0 w-2" />
        <div className="relative flex flex-wrap items-center gap-4">
          <button onClick={() => nav("control")} className="rounded-lg border border-ink-700 p-2.5 text-ink-300 transition-colors hover:border-brand-500 hover:text-brand-400" title="بازگشت"><Icon n="arrowR" className="w-5 h-5" /></button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-2xl text-white">{eq.name}</p>
              <Badge tone="ink" className="num">{ctl.controlNo}</Badge>
              <StatusBadge s={ctl.status} />
              {nokCount > 0 && <Badge tone="nok"><Icon n="alert" className="w-3.5 h-3.5" />{fa(nokCount)} مورد NOK</Badge>}
            </div>
            <p className="num mt-1 text-[11.5px] text-ink-400">{eq.code} — {eq.barcode} — {byId(db.units, eq.unitId)?.name}</p>
          </div>
          <div className="flex items-center gap-3">
            <AutoSaveChip state={saveState} time={fa(lastSave) || "—"} />
            <div className="relative h-12 w-12" title={`پیشرفت ${fa(progress)}٪`}>
              <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
                <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4.5" />
                <circle cx="22" cy="22" r="18" fill="none" stroke={nokCount ? "var(--color-nok-500)" : "var(--color-brand-400)"} strokeWidth="4.5" strokeLinecap="round"
                  strokeDasharray={`${(progress / 100) * 113} 113`} style={{ transition: "stroke-dasharray .5s cubic-bezier(.3,.8,.3,1)" }} />
              </svg>
              <span className="num absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white">{fa(progress)}٪</span>
            </div>
          </div>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="anim-pop mb-5 rounded-xl border border-nok-100 bg-nok-50 p-4">
          <p className="mb-2 flex items-center gap-2 text-[13px] font-bold text-nok-700"><Icon n="alert" className="w-4.5 h-4.5" /> تکمیل کنترل ممکن نشد:</p>
          <ul className="list-inside list-disc space-y-1 text-[12.5px] leading-6 text-nok-600">
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* ستون اطلاعات */}
        <div className="space-y-4">
          <Card title="اطلاعات کنترل" className="lg:sticky lg:top-4">
            <div className="space-y-4">
              <Field label="تاریخ واقعی کنترل" hint="ثبت تاریخ گذشته مجاز است — تغییر، Audit می‌شود">
                <DatePicker value={ctl.actualDate} onChange={onDatePick} />
              </Field>
              <Field label="شیفت" required>
                <Select value={ctl.shiftId || ""} onChange={(e) => setCtl({ ...ctl, shiftId: e.target.value })}>
                  <option value="">انتخاب شیفت…</option>
                  {db.shifts.filter((s) => s.status === "active").map((s) => <option key={s.id} value={s.id}>{s.name} ({fa(s.start)} تا {fa(s.end)})</option>)}
                </Select>
              </Field>
              <Field label="بازرس / تکنسین" required hint="شناسایی با رمز شخص (PIN) انجام می‌شود">
                <button type="button" onClick={() => { setIdPerson(ctl.inspectorId || ""); setIdModal(true); }}
                  className={cx("flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-[13.5px] transition-colors", ctl.inspectorId ? "border-ok-100 bg-ok-50 font-bold text-ok-700" : "border-linedark bg-white text-ink-400 hover:border-brand-500")}>
                  <span className="flex items-center gap-2"><Icon n="user" className="w-4 h-4" />{ctl.inspectorId ? personName(byId(db.persons, ctl.inspectorId)) : "شناسایی بازرس…"}</span>
                  <Icon n="key" className="w-4 h-4" />
                </button>
              </Field>

              {(eq.meterEnabled || cl.requiresMeter) && (
                <div className="rounded-xl border border-steel-100 bg-steel-50/60 p-3.5">
                  <p className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold text-steel-600"><Icon n="gauge" className="w-4.5 h-4.5" /> ساعت کارکرد تجهیز ({eq.meterUnit})</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block"><span className="mb-1 block text-[10.5px] font-bold text-ink-500">مقدار قبلی</span>
                      <input disabled value={ctl.meterPrev ?? ""} className="num w-full rounded-lg border border-line bg-ink-100/50 px-3 py-2.5 text-[13px] font-bold text-ink-500" /></label>
                    <label className="block"><span className="mb-1 block text-[10.5px] font-bold text-ink-500">مقدار فعلی *</span>
                      <input value={ctl.meterCurrent ?? ""} onChange={(e) => setCtl({ ...ctl, meterCurrent: e.target.value === "" ? null : Number(toEnDigits(e.target.value)) })}
                        className="num w-full rounded-lg border border-linedark bg-white px-3 py-2.5 text-[13px] font-bold focus:border-brand-500" placeholder="مثلاً 5030" /></label>
                  </div>
                  {ctl.meterCurrent != null && ctl.meterPrev != null && (
                    <p className={cx("num mt-2 text-[12px] font-bold", meterInvalid ? "text-nok-600" : "text-ok-600")}>
                      اختلاف: {fa(ctl.meterCurrent - ctl.meterPrev)} {eq.meterUnit}
                    </p>
                  )}
                  {meterInvalid && !meterOverride && (
                    <div className="anim-pop mt-2 rounded-lg border border-nok-100 bg-nok-50 p-2.5 text-[11.5px] leading-5 text-nok-700">
                      <b><Icon n="alert" className="mb-0.5 inline w-3.5 h-3.5" /> مقدار فعلی کمتر از مقدار قبلی است!</b>
                      <Input className="mt-1.5 py-2 text-[11.5px]" placeholder="دلیل اصلاح (الزامی)" value={meterReason} onChange={(e) => setMeterReason(e.target.value)} />
                      <Btn variant="danger" className="mt-1.5 w-full py-2 text-[11.5px]" onClick={() => {
                        if (meterReason.trim().length < 3) { toast("دلیل اصلاح را کامل بنویسید.", "warn"); return; }
                        setMeterOverride(true);
                        setCtl((c) => (c ? { ...c, meterNote: meterReason } : c));
                        audit("METER_OVERRIDE", "DailyControl", ctl.id, `ثبت ساعت کارکرد کمتر از مقدار قبلی با دلیل: ${meterReason}`, String(ctl.meterPrev), String(ctl.meterCurrent));
                        toast("اصلاح با دلیل ثبت شد و در Audit نشست.", "warn");
                      }}>تأیید اصلاح با دلیل</Btn>
                    </div>
                  )}
                  {meterInvalid && meterOverride && <p className="mt-2 rounded-lg bg-warn-50 px-2.5 py-1.5 text-[11px] font-bold text-warn-600">اصلاح با دلیل ثبت شد ✓ (Audit)</p>}
                </div>
              )}

              <Field label="توضیحات کلی کنترل">
                <Textarea value={ctl.notes} onChange={(e) => setCtl({ ...ctl, notes: e.target.value })} placeholder="توضیح اختیاری…" />
              </Field>

              {cl.requiresSignature && (
                <div>
                  <p className="mb-1.5 text-[12.5px] font-semibold text-ink-600">امضای بازرس <span className="text-nok-500">*</span></p>
                  <SignaturePad value={ctl.signature} onChange={(v) => setCtl((c) => (c ? { ...c, signature: v } : c))} />
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* چک‌لیست */}
        <div className="space-y-4">
          {grouped(cl.items, db.categories.map((c) => c.id)).map(([catId, items]) => {
            const cat = byId(db.categories, catId);
            const catOk = items.filter((it) => ctl.responses[it.id]?.value === "ok" || (ctl.responses[it.id]?.numericStatus === "normal" && ctl.responses[it.id]?.value)).length;
            const catNok = items.filter((it) => isNokResp(ctl.responses[it.id])).length;
            return (
              <Card key={catId} pad={false}
                title={<span className="flex items-center gap-2.5">{cat?.name || "عمومی"}
                  <span className="num rounded-md bg-ink-100 px-2 py-0.5 text-[10.5px] font-bold text-ink-500">{fa(items.length)} آیتم</span></span>}
                action={<span className="flex gap-1.5">{catNok > 0 && <Badge tone="nok">{fa(catNok)} NOK</Badge>}{catOk > 0 && <Badge tone="ok">{fa(catOk)} OK</Badge>}</span>}>
                <div className="divide-y divide-line">
                  {items.map((it, idx) => <ItemRow key={it.id} index={idx} item={it} resp={ctl.responses[it.id]} setResp={setResp} />)}
                </div>
              </Card>
            );
          })}

          {/* اقدام نهایی */}
          <div className="sticky bottom-3 z-30 rounded-2xl border border-line bg-card/95 p-4 shadow-xl shadow-ink-900/10 backdrop-blur">
            <div className="flex flex-wrap items-center gap-3">
              <div className="me-auto">
                <p className="text-[13px] font-bold text-ink-800">{fa(answered)} از {fa(cl.items.length)} آیتم پاسخ داده شده</p>
                <p className="text-[11px] text-ink-400">موارد NOK بدون شرح مشکل قابل ثبت نیستند</p>
              </div>
              <Btn variant="ghost" onClick={() => setCancelModal(true)} className="text-nok-500 hover:bg-nok-50"><Icon n="x" className="w-4 h-4" /> لغو کنترل</Btn>
              <Btn variant="outline" onClick={() => { saveControlDraft(ctl); setSaveState("saved"); setLastSave(nowHM()); toast("به‌صورت پیش‌نویس ذخیره شد — بعداً ادامه دهید.", "info"); }}>
                <Icon n="file" className="w-4 h-4" /> ذخیره Draft
              </Btn>
              <Btn variant={nokCount ? "warn" : "ok"} onClick={tryComplete} className="px-7 py-3 text-[14.5px]">
                <Icon n="check" className="w-5 h-5" /> تکمیل و ثبت نهایی
              </Btn>
            </div>
          </div>
        </div>
      </div>

      {/* شناسایی بازرس */}
      <Modal open={idModal} onClose={() => setIdModal(false)} title="شناسایی بازرس / تکنسین" w="max-w-md">
        <Field label="شخص" className="mb-4">
          <Select value={idPerson} onChange={(e) => setIdPerson(e.target.value)}>
            <option value="">انتخاب شخص…</option>
            {db.persons.filter((p) => p.status === "active").map((p) => (
              <option key={p.id} value={p.id}>{p.firstName} {p.lastName} — {p.position} ({fa(p.personnelCode)})</option>
            ))}
          </Select>
        </Field>
        {idPerson ? (
          <PinPad onDone={(pin) => {
            if (identifyPerson(idPerson, pin)) {
              setCtl((c) => (c ? { ...c, inspectorId: idPerson } : c));
              audit("IDENTIFY", "DailyControl", ctl.id, `شناسایی بازرس «${personName(byId(db.persons, idPerson))}» با رمز شخص (PIN)`);
              setIdModal(false);
              toast(`بازرس شناسایی شد: ${personName(byId(db.persons, idPerson))}`, "ok");
            } else {
              toast("رمز شناسایی اشتباه است.", "err");
              audit("IDENTIFY_FAILED", "DailyControl", ctl.id, "تلاش ناموفق شناسایی بازرس با PIN");
            }
          }} />
        ) : (
          <div className="rounded-xl border border-dashed border-linedark bg-paper p-6 text-center text-[12.5px] text-ink-400">
            ابتدا شخص را انتخاب کنید تا صفحه رمز شناسایی فعال شود.
          </div>
        )}
      </Modal>

      {/* تغییر تاریخ با دلیل */}
      <Modal open={!!dateModal} onClose={() => setDateModal(null)} title="تغییر تاریخ واقعی کنترل" w="max-w-md"
        footer={<>
          <Btn onClick={confirmDate} disabled={dateReason.trim().length < 3}><Icon n="check" className="w-4 h-4" /> ثبت تغییر</Btn>
          <Btn variant="ghost" onClick={() => setDateModal(null)}>انصراف</Btn>
        </>}>
        <p className="mb-3 text-[13px] leading-7 text-ink-600">
          تاریخ واقعی از <b className="num">{faDate(ctl.actualDate)}</b> به <b className="num text-brand-700">{faDate(dateModal?.date)}</b> تغییر می‌کند.
          این تغییر همراه با <b>مقدار قبلی، مقدار جدید، کاربر و دلیل</b> در Audit Log ثبت می‌شود.
        </p>
        <Field label="دلیل تغییر" required>
          <Textarea value={dateReason} onChange={(e) => setDateReason(e.target.value)} placeholder="مثلاً: ثبت با تأخیر کنترل روز گذشته" />
        </Field>
      </Modal>

      <Confirm open={cancelModal} onClose={() => setCancelModal(false)} danger yesLabel="بله، لغو شود"
        title="لغو کنترل روزانه" text={<>کنترل <b className="num">{ctl.controlNo}</b> لغو می‌شود. پاسخ‌های ثبت‌شده تا این لحظه به‌عنوان پیش‌نویس در سیستم باقی می‌ماند و از بین نمی‌رود.</>}
        onYes={() => { cancelControl(ctl.id, cancelReason); nav("control"); }} />
    </div>
  );
}

/* ---------------- ردیف آیتم ---------------- */
function ItemRow({ item, resp, setResp, index }: {
  item: { id: string; title: string; type: string; required: boolean; unit?: string; min?: number; max?: number; warnMin?: number; warnMax?: number; photoOnNok: boolean; categoryId: string };
  resp?: Resp; setResp: (id: string, patch: Partial<Resp>) => void; index: number;
}) {
  const db = useDB();
  const v = resp?.value || "";
  const nok = isNokResp(resp);
  const answered = !!v;

  const numStatus = resp && item.type === "numeric" && v !== "" ? numericStatusOf(item, parseFloat(v)) : null;

  const big = (active: boolean, kind: "ok" | "nok", label: string, icon: string) => (
    <button type="button" onClick={() => setResp(item.id, kind === "ok"
      ? { value: "ok", description: undefined, failureLocationId: undefined, priorityId: undefined, photo: undefined, numericStatus: undefined }
      : { value: "nok", numericStatus: undefined })}
      className={cx("flex flex-1 items-center justify-center gap-2 rounded-xl border-2 py-3.5 text-[15px] font-extrabold transition-all duration-150 active:scale-[0.97]",
        active && kind === "ok" ? "border-ok-500 bg-ok-500 text-white shadow-lg shadow-ok-500/30" :
        active && kind === "nok" ? "border-nok-500 bg-nok-500 text-white shadow-lg shadow-nok-500/30" :
        "border-line bg-white text-ink-400 hover:border-ink-300")}>
      <Icon n={icon} className="w-5.5 h-5.5" sw={2.2} /> {label}
    </button>
  );

  return (
    <div className={cx("p-4 sm:p-5 transition-colors", nok ? "bg-nok-50/50" : answered ? "bg-ok-50/30" : "")}>
      <div className="flex flex-wrap items-start gap-3">
        <span className={cx("num mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold", answered ? (nok ? "bg-nok-500 text-white" : "bg-ok-500 text-white") : "bg-ink-100 text-ink-400")}>
          {answered ? <Icon n={nok ? "alert" : "check"} className="w-4 h-4" sw={2.4} /> : fa(index + 1)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold leading-7 text-ink-800">{item.title} {item.required && <span className="text-nok-500">*</span>}</p>

          {item.type === "oknok" && <div className="mt-2.5 flex gap-2.5">{big(v === "ok", "ok", "سالم (OK)", "check")}{big(v === "nok", "nok", "دارای مشکل (NOK)", "alert")}</div>}

          {item.type === "yesno" && <div className="mt-2.5 flex gap-2.5">{big(v === "yes", "ok", "بله", "check")}{big(v === "no", "nok", "خیر", "x")}</div>}

          {item.type === "numeric" && (
            <div className="mt-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <input inputMode="decimal" value={v} onChange={(e) => setResp(item.id, { value: toEnDigits(e.target.value), numericStatus: undefined })}
                  onBlur={() => { if (v !== "" && !Number.isNaN(parseFloat(v))) setResp(item.id, { value: v, numericStatus: numericStatusOf(item, parseFloat(v)) }); }}
                  className={cx("num w-36 rounded-xl border-2 bg-white px-4 py-3 text-[16px] font-bold transition-colors focus:outline-none",
                    numStatus === "critical" ? "border-nok-500 text-nok-600" : numStatus === "warning" ? "border-warn-500 text-warn-600" : numStatus === "normal" ? "border-ok-500 text-ok-700" : "border-linedark")}
                  placeholder="مقدار" />
                {item.unit && <span className="text-[13px] font-bold text-ink-500">{item.unit}</span>}
                {numStatus && (
                  <Badge tone={numStatus === "critical" ? "nok" : numStatus === "warning" ? "warn" : "ok"}>
                    {numStatus === "critical" ? "بحرانی — NOK" : numStatus === "warning" ? "هشدار" : "طبیعی"}
                  </Badge>
                )}
              </div>
              <p className="num mt-1.5 text-[10.5px] text-ink-400">
                محدوده مجاز: {fa(item.min ?? "—")} تا {fa(item.max ?? "—")} {item.unit} — هشدار: خارج از {fa(item.warnMin ?? "—")} تا {fa(item.warnMax ?? "—")} — خارج از محدوده مجاز = NOK خودکار
              </p>
              {numStatus === "critical" && !resp?.description && <p className="mt-1 text-[11.5px] font-bold text-nok-600">مقدار بحرانی ثبت شد — شرح مشکل در پایین الزامی است.</p>}
            </div>
          )}

          {item.type === "text" && (
            <Textarea className="mt-2.5" value={v} onChange={(e) => setResp(item.id, { value: e.target.value })} placeholder="توضیح…" />
          )}

          {/* پنل ثبت مشکل هنگام NOK */}
          {(item.type === "oknok" || item.type === "yesno" || item.type === "numeric") && nok && (
            <div className="anim-fade-up mt-3 rounded-xl border border-nok-100 bg-white p-3.5">
              <p className="mb-2.5 flex items-center gap-2 text-[12px] font-extrabold text-nok-600"><Icon n="wrench" className="w-4 h-4" /> ثبت مشکل (NOK)</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="شرح مشکل" required className="sm:col-span-2">
                  <Textarea value={resp?.description || ""} onChange={(e) => setResp(item.id, { description: e.target.value })} placeholder="شرح دقیق مشکل…" />
                </Field>
                <Field label="اولویت" required>
                  <Select value={resp?.priorityId || ""} onChange={(e) => setResp(item.id, { priorityId: e.target.value })}>
                    <option value="">انتخاب…</option>
                    {db.priorities.filter((p) => p.status === "active").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </Select>
                </Field>
                <Field label="محل خرابی">
                  <Select value={resp?.failureLocationId || ""} onChange={(e) => setResp(item.id, { failureLocationId: e.target.value })}>
                    <option value="">انتخاب…</option>
                    {db.failureLocations.filter((f) => f.status === "active").map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </Select>
                </Field>
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-[12px] font-semibold text-ink-600">عکس {item.photoOnNok ? <span className="text-nok-500">* الزامی</span> : "(اختیاری)"}</p>
                  <PhotoInput value={resp?.photo} onChange={(val) => setResp(item.id, { photo: val })} required={item.photoOnNok} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function grouped<T extends { categoryId: string }>(items: T[], catIds: string[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  [...items].sort((a, b) => catIds.indexOf(a.categoryId) - catIds.indexOf(b.categoryId)).forEach((it) => {
    map.set(it.categoryId, [...(map.get(it.categoryId) || []), it]);
  });
  return [...map.entries()];
}

/* ---------------- صفحه پایان ---------------- */
function DoneScreen({ ctl, done, nav }: { ctl: DailyControl; done: { nok: number; ok: number; problems: string[]; mrId?: string }; nav: NavFn }) {
  const db = useDB();
  const eq = byId(db.equipment, ctl.equipmentId);
  const created = db.problems.filter((p) => done.problems.includes(p.id));
  const mr = done.mrId ? byId(db.requests, done.mrId) : undefined;
  return (
    <div className="anim-fade-up mx-auto max-w-2xl">
      <div className="overflow-hidden rounded-2xl bg-ink-900">
        <div className={`h-2 ${done.nok ? "bg-nok-500" : "bg-ok-500"}`} />
        <div className="grid-dark p-8 text-center">
          <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${done.nok ? "bg-nok-500/15 text-nok-500" : "bg-ok-500/15 text-ok-500"}`}>
            <Icon n={done.nok ? "alert" : "check"} className="w-9 h-9" sw={2.2} />
          </span>
          <h2 className="font-display mt-4 text-3xl text-white">کنترل روزانه ثبت شد</h2>
          <p className="num mt-1 text-[12.5px] text-ink-400">{ctl.controlNo} — {eq?.name} — {faDate(ctl.actualDate)}</p>
          <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3">
            <div className="rounded-xl bg-ok-500/10 p-3.5"><p className="num font-display text-2xl text-ok-500">{fa(done.ok)}</p><p className="text-[11px] font-bold text-ink-300">مورد سالم</p></div>
            <div className="rounded-xl bg-nok-500/10 p-3.5"><p className="num font-display text-2xl text-nok-500">{fa(done.nok)}</p><p className="text-[11px] font-bold text-ink-300">مورد NOK</p></div>
            <div className="rounded-xl bg-brand-500/10 p-3.5"><p className="num font-display text-2xl text-brand-400">{fa(created.length)}</p><p className="text-[11px] font-bold text-ink-300">مشکل ثبت‌شده</p></div>
          </div>
          {created.length > 0 && (
            <div className="mx-auto mt-5 max-w-md space-y-2 text-start">
              {created.map((p) => (
                <div key={p.id} className="flex items-center gap-2.5 rounded-lg border border-ink-700 bg-ink-850 px-3.5 py-2.5 text-[12px] text-ink-200">
                  <Icon n="wrench" className="w-4 h-4 shrink-0 text-nok-500" />
                  <span className="flex-1">{p.itemTitle} — <span className="text-ink-400">{byId(db.priorities, p.priorityId)?.name}</span></span>
                  <span className="num font-bold text-brand-400">{p.code}</span>
                </div>
              ))}
              {mr && (
                <div className="flex items-center gap-2.5 rounded-lg border border-brand-500/40 bg-brand-500/10 px-3.5 py-2.5 text-[12px] text-brand-300">
                  <Icon n="send" className="w-4 h-4 shrink-0" />
                  <span className="flex-1">درخواست رسیدگی خودکار ایجاد شد (Business Rule فعال است)</span>
                  <span className="num font-bold">{mr.code}</span>
                </div>
              )}
            </div>
          )}
          <p className="mt-5 text-[11.5px] text-ink-500">داشبورد، گزارش‌ها، تاریخچه تجهیز و Audit Log هم‌اکنون به‌روز شدند.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Btn onClick={() => nav("dashboard")}><Icon n="dashboard" className="w-4 h-4" /> داشبورد</Btn>
            <Btn variant="outline" className="border-ink-600 bg-transparent text-ink-200" onClick={() => nav("control")}><Icon n="plus" className="w-4 h-4" /> کنترل جدید</Btn>
            <Btn variant="ghost" className="text-ink-300" onClick={() => nav("eq", { id: ctl.equipmentId })}><Icon n="box" className="w-4 h-4" /> تاریخچه تجهیز</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
