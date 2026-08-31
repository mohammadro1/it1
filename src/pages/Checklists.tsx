import { useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, Confirm, Empty, Field, Input, Modal, Select, StatusBadge, Textarea, Toggle, toast } from "../components/ui";
import { addEntity, audit, can, mutate, toggleEntityStatus, updateEntity, useDB } from "../lib/store";
import { byId, cx, fa, nowISO, uid } from "../lib/utils";
import type { Checklist, ChecklistItem, RespType } from "../lib/types";
import { RESP_TYPE_FA } from "../lib/types";
import type { NavFn } from "./Dashboard";

export default function Checklists({ nav }: { nav: NavFn }) {
  const db = useDB();
  const [sel, setSel] = useState<string | null>(null);
  const cl = sel ? byId(db.checklists, sel) : null;

  if (cl) return <ChecklistEditor cl={cl} onBack={() => setSel(null)} />;

  const createNew = () => {
    const id = uid();
    addEntity("checklists", {
      id, code: `CL-${String(db.checklists.length + 1).padStart(3, "0")}`, name: "چک‌لیست جدید", description: "",
      status: "active", requiresSignature: false, requiresMeter: false, items: [], createdAt: nowISO(), createdBy: "me", updatedAt: nowISO(),
    } as Checklist, "چک‌لیست جدید");
    setSel(id);
    toast("چک‌لیست ایجاد شد — حالا دسته و آیتم‌ها را تعریف کنید.", "ok");
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-ink-900">موتور چک‌لیست</h1>
          <p className="mt-1 text-[13px] text-ink-500">Checklist / Category / Item / نوع پاسخ / حدود عددی — همه بدون تغییر Source Code</p>
        </div>
        {can("checklist.manage") && <Btn onClick={createNew}><Icon n="plus" className="w-4.5 h-4.5" /> چک‌لیست جدید</Btn>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.checklists.map((c) => {
          const assigned = db.equipment.filter((e) => e.checklistId === c.id).length;
          const last = db.controls.filter((x) => x.checklistId === c.id && x.status === "completed").sort((a, b) => b.actualDate.localeCompare(a.actualDate))[0];
          return (
            <button key={c.id} onClick={() => setSel(c.id)}
              className="group relative overflow-hidden rounded-xl border border-line bg-card p-5 text-start shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500/60 hover:shadow-lg">
              <div className="hazard absolute inset-x-0 top-0 h-1 opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="flex items-center justify-between">
                <span className="num rounded-lg bg-ink-900 px-2.5 py-1 text-[11px] font-bold text-brand-400">{c.code}</span>
                <StatusBadge s={c.status} />
              </div>
              <p className="font-display mt-3 text-xl text-ink-900">{c.name}</p>
              <p className="mt-1 line-clamp-2 text-[12px] leading-6 text-ink-400">{c.description || "بدون توضیح"}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold text-ink-500">
                <Badge tone="brand">{fa(c.items.length)} آیتم</Badge>
                <Badge tone="steel">{fa(assigned)} تجهیز متصل</Badge>
                {c.requiresSignature && <Badge tone="warn">امضا</Badge>}
                {c.requiresMeter && <Badge tone="steel">Meter</Badge>}
              </div>
              {last && <p className="num mt-3 text-[10.5px] text-ink-400">آخرین اجرا: {last.actualDate}</p>}
            </button>
          );
        })}
        {!db.checklists.length && <div className="md:col-span-3"><Empty icon="list" title="چک‌لیستی تعریف نشده" sub="اولین چک‌لیست کنترل روزانه را بسازید." /></div>}
      </div>
    </div>
  );
}

/* ---------------- ویرایشگر چک‌لیست ---------------- */
function ChecklistEditor({ cl, onBack }: { cl: Checklist; onBack: () => void }) {
  const db = useDB();
  const [itemModal, setItemModal] = useState<ChecklistItem | "new" | null>(null);
  const [delItem, setDelItem] = useState<ChecklistItem | null>(null);
  const [hdr, setHdr] = useState({ name: cl.name, description: cl.description, requiresSignature: cl.requiresSignature, requiresMeter: cl.requiresMeter, status: cl.status });
  const [dirty, setDirty] = useState(false);

  const saveHdr = () => {
    updateEntity("checklists", cl.id, hdr, `چک‌لیست «${hdr.name}»`);
    setDirty(false);
    toast("تنظیمات چک‌لیست ذخیره شد.", "ok");
  };

  const move = (idx: number, dir: -1 | 1) => {
    mutate((d) => {
      const c = byId(d.checklists, cl.id)!;
      const items = [...c.items].sort((a, b) => a.sortOrder - b.sortOrder);
      const j = idx + dir;
      if (j < 0 || j >= items.length) return;
      const [it] = items.splice(idx, 1);
      items.splice(j, 0, it);
      c.items = items.map((x, i) => ({ ...x, sortOrder: i }));
      c.updatedAt = nowISO();
    });
  };

  const items = [...cl.items].sort((a, b) => a.sortOrder - b.sortOrder);
  const assigned = db.equipment.filter((e) => e.checklistId === cl.id);

  return (
    <div className="mx-auto max-w-4xl">
      <button onClick={onBack} className="mb-4 flex items-center gap-2 text-[12.5px] font-bold text-steel-600 hover:underline"><Icon n="arrowR" className="w-4 h-4" /> همه چک‌لیست‌ها</button>

      <Card className="mb-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="نام چک‌لیست" required><Input value={hdr.name} onChange={(e) => { setHdr({ ...hdr, name: e.target.value }); setDirty(true); }} /></Field>
          <Field label="وضعیت"><Select value={hdr.status} onChange={(e) => { setHdr({ ...hdr, status: e.target.value as Checklist["status"] }); setDirty(true); }}><option value="active">فعال</option><option value="inactive">غیرفعال</option></Select></Field>
          <Field label="توضیحات" className="md:col-span-2"><Textarea value={hdr.description} onChange={(e) => { setHdr({ ...hdr, description: e.target.value }); setDirty(true); }} /></Field>
          <div className="flex flex-wrap items-center gap-6 md:col-span-2 rounded-xl border border-line bg-paper/60 px-4 py-3">
            <Toggle checked={hdr.requiresSignature} onChange={(v) => { setHdr({ ...hdr, requiresSignature: v }); setDirty(true); }} label="امضای بازرس الزامی" />
            <Toggle checked={hdr.requiresMeter} onChange={(v) => { setHdr({ ...hdr, requiresMeter: v }); setDirty(true); }} label="ثبت ساعت کارکرد (Meter) الزامی" />
            {dirty && <Btn className="ms-auto" onClick={saveHdr}><Icon n="check" className="w-4 h-4" /> ذخیره تنظیمات</Btn>}
          </div>
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl text-ink-900">آیتم‌های چک‌لیست <span className="num text-[13px] text-ink-400">({fa(items.length)})</span></h2>
        {can("checklist.manage") && <Btn onClick={() => setItemModal("new")}><Icon n="plus" className="w-4 h-4" /> آیتم جدید</Btn>}
      </div>

      {items.length ? (
        <div className="overflow-hidden rounded-xl border border-line bg-card">
          {items.map((it, idx) => {
            const cat = byId(db.categories, it.categoryId);
            return (
              <div key={it.id} className={cx("flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-paper/70", idx !== items.length - 1 && "border-b border-line")}>
                <span className="num flex h-8 w-8 items-center justify-center rounded-lg bg-ink-100 text-[12.5px] font-bold text-ink-600">{fa(idx + 1)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-ink-900">{it.title} {it.required && <span className="text-nok-500">*</span>}</p>
                  <p className="num mt-0.5 text-[11px] text-ink-400">
                    {RESP_TYPE_FA[it.type]} — {cat?.name}
                    {it.type === "numeric" && <> — محدوده: {fa(it.min ?? "—")} تا {fa(it.max ?? "—")} {it.unit} (هشدار {fa(it.warnMin ?? "—")} تا {fa(it.warnMax ?? "—")})</>}
                    {it.photoOnNok && " — عکس هنگام NOK الزامی"}
                  </p>
                </div>
                <Badge tone="gray">{cat?.name}</Badge>
                {can("checklist.manage") && (
                  <div className="flex items-center gap-0.5">
                    <button className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" disabled={idx === 0} onClick={() => move(idx, -1)} title="بالا"><Icon n="chevronD" className="w-4 h-4 rotate-180" /></button>
                    <button className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700 disabled:opacity-30" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} title="پایین"><Icon n="chevronD" className="w-4 h-4" /></button>
                    <button className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-steel-600" onClick={() => setItemModal(it)} title="ویرایش"><Icon n="pencil" className="w-4 h-4" /></button>
                    <button className="rounded-lg p-1.5 text-ink-400 hover:bg-nok-50 hover:text-nok-500" onClick={() => setDelItem(it)} title="حذف"><Icon n="trash" className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : <Empty icon="list" title="آیتمی تعریف نشده" sub="اولین سؤال/آیتم کنترلی را اضافه کنید." />}

      <Card className="mt-5" title="تجهیزات متصل به این چک‌لیست" pad={false}>
        {assigned.length ? (
          <div className="flex flex-wrap gap-2 p-5">
            {assigned.map((e) => <Badge key={e.id} tone="ink" className="cursor-pointer" >{e.name}</Badge>)}
            <span className="text-[11px] text-ink-400 self-center">اتصال از فرم ویرایش هر تجهیز انجام می‌شود.</span>
          </div>
        ) : <p className="px-5 py-6 text-center text-[12.5px] text-ink-400">هنوز تجهیزی به این چک‌لیست متصل نیست — در فرم «تجهیزات» فیلد چک‌لیست را تنظیم کنید.</p>}
      </Card>

      {itemModal && <ItemForm cl={cl} initial={itemModal === "new" ? null : itemModal} onClose={() => setItemModal(null)} />}
      <Confirm open={!!delItem} onClose={() => setDelItem(null)} danger title="حذف آیتم چک‌لیست"
        text={<>آیتم «<b>{delItem?.title}</b>» از چک‌لیست حذف می‌شود. پاسخ‌های ثبت‌شده قبلی در سوابق کنترل‌ها باقی می‌مانند.</>}
        onYes={() => {
          mutate((d) => { const c = byId(d.checklists, cl.id)!; c.items = c.items.filter((x) => x.id !== delItem!.id).map((x, i) => ({ ...x, sortOrder: i })); c.updatedAt = nowISO(); });
          audit("DELETE", "ChecklistItem", delItem!.id, `حذف آیتم «${delItem!.title}» از ${cl.name}`);
          toast("آیتم حذف شد.", "ok");
        }} />
    </div>
  );
}

/* ---------------- فرم آیتم ---------------- */
function ItemForm({ cl, initial, onClose }: { cl: Checklist; initial: ChecklistItem | null; onClose: () => void }) {
  const db = useDB();
  const [f, setF] = useState<ChecklistItem>(initial ? { ...initial } : {
    id: uid(), title: "", categoryId: db.categories[0]?.id || "", type: "oknok", required: true,
    sortOrder: cl.items.length, unit: "", photoOnNok: false,
  });
  const set = (k: keyof ChecklistItem, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const [err, setErr] = useState("");

  const save = () => {
    if (!f.title.trim()) { setErr("عنوان آیتم الزامی است."); return; }
    if (f.type === "numeric") {
      if (f.min == null || f.max == null) { setErr("برای آیتم عددی، حداقل و حداکثر محدوده مجاز الزامی است."); return; }
      if ((f.warnMin == null || f.warnMax == null)) { setErr("محدوده هشدار (Warning) را تعیین کنید."); return; }
      if (f.min >= f.max) { setErr("حداکثر باید بزرگ‌تر از حداقل باشد."); return; }
    }
    mutate((d) => {
      const c = byId(d.checklists, cl.id)!;
      const i = c.items.findIndex((x) => x.id === f.id);
      if (i >= 0) c.items[i] = f; else c.items = [...c.items, f];
      c.updatedAt = nowISO();
    });
    audit(initial ? "UPDATE" : "CREATE", "ChecklistItem", f.id, `${initial ? "ویرایش" : "ایجاد"} آیتم «${f.title}» در ${cl.name}`);
    toast(initial ? "آیتم ویرایش شد." : "آیتم به چک‌لیست اضافه شد.", "ok");
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={initial ? "ویرایش آیتم" : "آیتم جدید چک‌لیست"} w="max-w-xl"
      footer={<><Btn onClick={save}><Icon n="check" className="w-4 h-4" /> ذخیره آیتم</Btn><Btn variant="ghost" onClick={onClose}>انصراف</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="عنوان سؤال / آیتم" required className="sm:col-span-2"><Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="مثلاً: نشتی روغن وجود ندارد" /></Field>
        <Field label="دسته‌بندی"><Select value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>{db.categories.filter((c) => c.status === "active").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="نوع پاسخ"><Select value={f.type} onChange={(e) => set("type", e.target.value as RespType)}>{(Object.keys(RESP_TYPE_FA) as RespType[]).map((t) => <option key={t} value={t}>{RESP_TYPE_FA[t]}</option>)}</Select></Field>
        <div className="flex items-center gap-6 sm:col-span-2 rounded-xl border border-line bg-paper/60 px-4 py-3">
          <Toggle checked={f.required} onChange={(v) => set("required", v)} label="الزامی (Mandatory)" />
          {(f.type === "oknok" || f.type === "yesno") && <Toggle checked={f.photoOnNok} onChange={(v) => set("photoOnNok", v)} label="عکس هنگام NOK الزامی" />}
        </div>
        {f.type === "numeric" && <>
          <Field label="واحد اندازه‌گیری"><Input value={f.unit || ""} onChange={(e) => set("unit", e.target.value)} placeholder="bar / °C / Volt …" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="حداکثر مجاز (Max)"><Input className="num" value={f.max ?? ""} onChange={(e) => set("max", e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
            <Field label="حداقل مجاز (Min)"><Input className="num" value={f.min ?? ""} onChange={(e) => set("min", e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <Field label="مرز بالای هشدار" hint="بیشتر = هشدار"><Input className="num" value={f.warnMax ?? ""} onChange={(e) => set("warnMax", e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
            <Field label="مرز پایین هشدار" hint="کمتر = هشدار"><Input className="num" value={f.warnMin ?? ""} onChange={(e) => set("warnMin", e.target.value === "" ? undefined : Number(e.target.value))} /></Field>
          </div>
          <p className="sm:col-span-2 rounded-lg bg-steel-50 px-3.5 py-2.5 text-[11.5px] leading-6 text-steel-600">
            خارج از محدوده هشدار = وضعیت «هشدار» — خارج از محدوده مجاز (Min/Max) = «بحرانی» و به‌صورت خودکار <b>NOK</b> محسوب می‌شود و شرح مشکل الزامی می‌گردد.
          </p>
        </>}
        {err && <p className="sm:col-span-2 rounded-lg bg-nok-50 px-3.5 py-2.5 text-[12.5px] font-bold text-nok-600">{err}</p>}
      </div>
    </Modal>
  );
}
