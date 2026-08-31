import React, { useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, Confirm, Empty, Field, Input, Modal, PageHead, SearchInput, Select, StatusBadge, Tabs, toast } from "../components/ui";
import { addEntity, audit, can, mutate, toggleEntityStatus, updateEntity, useDB } from "../lib/store";
import { cx, fa, nowISO, uid } from "../lib/utils";
import type { DB } from "../lib/types";

type CollKey = "units" | "shifts" | "equipGroups" | "equipTypes" | "failureLocations" | "priorities" | "categories" | "workGroups";

const LABELS: Record<CollKey, string> = {
  units: "واحدها", shifts: "شیفت‌ها", equipGroups: "گروه تجهیزات", equipTypes: "نوع تجهیز",
  failureLocations: "محل خرابی", priorities: "اولویت‌ها", categories: "دسته‌های چک‌لیست", workGroups: "گروه‌های کاری",
};
const SINGULAR: Record<CollKey, string> = {
  units: "واحد", shifts: "شیفت", equipGroups: "گروه تجهیز", equipTypes: "نوع تجهیز",
  failureLocations: "محل خرابی", priorities: "اولویت", categories: "دسته", workGroups: "گروه کاری",
};

export default function MasterData() {
  const db = useDB();
  const [tab, setTab] = useState<CollKey>("units");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ id: string } | "new" | null>(null);
  const [del, setDel] = useState<{ id: string; name: string } | null>(null);

  const rows = (db[tab] as { id: string; code: string; name: string; status: string }[])
    .filter((r) => !q || r.name.includes(q) || r.code.toLowerCase().includes(q.toLowerCase()));

  const usage = (id: string): string => {
    if (tab === "units") return `${db.equipment.filter((e) => e.unitId === id).length} تجهیز، ${db.persons.filter((p) => p.unitId === id).length} شخص`;
    if (tab === "shifts") return `${db.controls.filter((c) => c.shiftId === id).length} کنترل`;
    if (tab === "equipGroups") return `${db.equipment.filter((e) => e.groupId === id).length} تجهیز`;
    if (tab === "equipTypes") return `${db.equipment.filter((e) => e.typeId === id).length} تجهیز`;
    if (tab === "failureLocations") return `${db.problems.filter((p) => p.failureLocationId === id).length} مشکل`;
    if (tab === "priorities") return `${db.problems.filter((p) => p.priorityId === id).length} مشکل`;
    if (tab === "categories") return `${db.checklists.reduce((s, c) => s + c.items.filter((i) => i.categoryId === id).length, 0)} آیتم`;
    if (tab === "workGroups") return `${db.persons.filter((p) => p.workGroupIds.includes(id)).length} شخص`;
    return "";
  };

  return (
    <div>
      <PageHead title="داده‌های پایه (Master Data)" sub="کاملاً Dynamic — ایجاد، ویرایش و فعال/غیرفعال‌سازی بدون تغییر Source Code (Soft Delete)" />
      <Tabs active={tab} onChange={(t) => { setTab(t as CollKey); setQ(""); }}
        tabs={(Object.keys(LABELS) as CollKey[]).map((k) => ({ id: k, label: LABELS[k], badge: (db[k] as unknown[]).length }))} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-xs"><SearchInput value={q} onChange={setQ} placeholder={`جستجوی ${LABELS[tab]}…`} /></div>
        {can("master.manage") && <Btn onClick={() => setEdit("new")}><Icon n="plus" className="w-4.5 h-4.5" /> {SINGULAR[tab]} جدید</Btn>}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-card">
        {rows.length ? (
          <table className="w-full text-[13px]">
            <thead className="bg-paper text-[11px] text-ink-500">
              <tr>
                <th className="px-4 py-3 text-start font-bold">کد</th><th className="px-4 py-3 text-start font-bold">نام</th>
                <th className="hidden px-4 py-3 text-start font-bold sm:table-cell">جزئیات</th>
                <th className="px-4 py-3 text-start font-bold">استفاده</th>
                <th className="px-4 py-3 text-start font-bold">وضعیت</th>
                {can("master.manage") && <th className="px-4 py-3" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="group transition-colors hover:bg-paper/70">
                  <td className="num px-4 py-3 font-bold text-steel-600">{r.code}</td>
                  <td className="px-4 py-3 font-semibold text-ink-900">
                    {tab === "equipGroups" && <Icon n={(r as { icon?: string }).icon || "box"} className="mb-0.5 me-1.5 inline w-4 h-4 text-brand-600" />}
                    {r.name}
                  </td>
                  <td className="num hidden px-4 py-3 text-[12px] text-ink-500 sm:table-cell">{detailOf(tab, r, db)}</td>
                  <td className="px-4 py-3 text-[12px] text-ink-400">{usage(r.id)}</td>
                  <td className="px-4 py-3"><StatusBadge s={r.status} /></td>
                  {can("master.manage") && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button className="rounded-lg p-2 text-ink-500 hover:bg-ink-100" title="ویرایش" onClick={() => setEdit({ id: r.id })}><Icon n="pencil" className="w-4 h-4" /></button>
                        <button className={cx("rounded-lg p-2", r.status === "active" ? "text-warn-500 hover:bg-warn-50" : "text-ok-600 hover:bg-ok-50")}
                          title={r.status === "active" ? "غیرفعال‌سازی" : "فعال‌سازی"}
                          onClick={() => { toggleEntityStatus(tab, r.id, `${SINGULAR[tab]} «${r.name}»`); toast(r.status === "active" ? "غیرفعال شد (Soft Delete — حذف فیزیکی نمی‌شود)" : "فعال شد", "ok"); }}>
                          <Icon n={r.status === "active" ? "pause" : "play"} className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon="layers" title={`هیچ ${SINGULAR[tab]}ی پیدا نشد`} sub={can("master.manage") ? "مورد جدیدی بسازید — بلافاصله در فرم‌های مرتبط قابل استفاده است." : "موردی ثبت نشده است."} />}
      </div>

      {/* Business Rule */}
      <Card className="mt-6" title="Business Rule — نتیجه NOK">
        <div className="flex flex-wrap items-center gap-4">
          <RulesToggle />
          <p className="max-w-xl text-[12px] leading-6 text-ink-400">
            حالت ۱ (خاموش): NOK فقط به‌عنوان مشکل ثبت و در گزارش‌ها نمایش داده می‌شود.
            حالت ۲ (روشن): علاوه بر ثبت مشکل، <b className="text-ink-700">درخواست رسیدگی (Maintenance Request)</b> به‌صورت خودکار ایجاد می‌شود.
          </p>
        </div>
      </Card>

      {edit && <MasterForm coll={tab} id={edit === "new" ? null : edit.id} onClose={() => setEdit(null)} />}
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="غیرفعال‌سازی" onYes={() => del && toggleEntityStatus(tab, del.id, del.name)}
        text={<>«{del?.name}» غیرفعال می‌شود (Soft Delete). سوابق قبلی دست نمی‌خورند.</>} />
    </div>
  );
}

function RulesToggle() {
  const db = useDB();
  return (
    <button
      onClick={() => {
        if (!can("master.manage")) { toast("دسترسی تغییر تنظیمات ندارید.", "err"); return; }
        const next = !db.rules.autoMaintenanceRequest;
        mutate((d) => { d.rules.autoMaintenanceRequest = next; });
        audit("RULE_CHANGE", "BusinessRule", "autoMaintenanceRequest", `تغییر Business Rule ایجاد خودکار درخواست رسیدگی ← ${next ? "فعال" : "غیرفعال"}`);
        toast(next ? "NOK از این پس درخواست رسیدگی خودکار ایجاد می‌کند." : "NOK فقط ثبت مشکل می‌شود.", "ok");
      }}
      className={cx("flex items-center gap-3 rounded-xl border-2 px-4 py-3 transition-all active:scale-[0.98]", db.rules.autoMaintenanceRequest ? "border-ok-500 bg-ok-50" : "border-line bg-white")}>
      <span className={cx("relative h-6 w-11 rounded-full transition-colors", db.rules.autoMaintenanceRequest ? "bg-ok-500" : "bg-ink-200")}>
        <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", db.rules.autoMaintenanceRequest ? "right-[22px]" : "right-0.5")} />
      </span>
      <span className="text-start">
        <span className="block text-[13px] font-extrabold text-ink-900">ایجاد خودکار درخواست رسیدگی</span>
        <span className="block text-[11px] text-ink-400">وضعیت فعلی: {db.rules.autoMaintenanceRequest ? "فعال" : "غیرفعال"}</span>
      </span>
    </button>
  );
}

function detailOf(tab: CollKey, r: { id: string } & Record<string, unknown>, db: DB): string {
  if (tab === "shifts") return `${r.start} تا ${r.end}`;
  if (tab === "units") return r.manager ? `مسئول: ${r.manager}` : "";
  if (tab === "priorities") return `سطح ${r.level}`;
  if (tab === "workGroups") return `${db.persons.filter((p) => p.workGroupIds.includes(r.id)).length} عضو`;
  return "";
}

/* ---------------- فرم عمومی Master Data ---------------- */
function MasterForm({ coll, id, onClose }: { coll: CollKey; id: string | null; onClose: () => void }) {
  const db = useDB();
  const existing = id ? (db[coll] as { id: string }[]).find((x) => x.id === id) : null;
  const n = (db[coll] as unknown[]).length;
  const [f, setF] = useState<Record<string, unknown>>(existing ? { ...existing } : {
    id: uid(), code: `${coll.slice(0, 2).toUpperCase()}-${String(n + 1).padStart(2, "0")}`, name: "",
    status: "active", sortOrder: n, createdAt: nowISO(), createdBy: "me",
    ...(coll === "shifts" ? { start: "06:00", end: "14:00" } : {}),
    ...(coll === "priorities" ? { level: 2 } : {}),
    ...(coll === "equipGroups" ? { icon: "box" } : {}),
    ...(coll === "units" ? { manager: "", parentId: null, description: "" } : {}),
    ...(coll === "workGroups" || coll === "equipTypes" ? { description: "" } : {}),
  });
  const [err, setErr] = useState("");
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    if (!String(f.name || "").trim()) { setErr("نام الزامی است."); return; }
    if ((db[coll] as { id: string; code: string }[]).some((x) => x.id !== f.id && x.code === f.code)) { setErr("کد تکراری است."); return; }
    if (existing) { updateEntity(coll, existing.id, f, `${SINGULAR[coll]} «${f.name}»`); toast("ویرایش ذخیره شد.", "ok"); }
    else { addEntity(coll, f, `${SINGULAR[coll]} «${f.name}»`); toast(`${SINGULAR[coll]} «${f.name}» ایجاد شد و همین حالا در فرم‌ها قابل انتخاب است.`, "ok"); }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={existing ? `ویرایش ${SINGULAR[coll]}` : `${SINGULAR[coll]} جدید`} w="max-w-md"
      footer={<><Btn onClick={save}><Icon n="check" className="w-4 h-4" /> ذخیره</Btn><Btn variant="ghost" onClick={onClose}>انصراف</Btn></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="کد" required><Input dir="ltr" value={String(f.code ?? "")} onChange={(e) => set("code", e.target.value)} /></Field>
          <Field label="نام" required><Input value={String(f.name ?? "")} onChange={(e) => set("name", e.target.value)} /></Field>
        </div>
        {coll === "shifts" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="ساعت شروع"><Input dir="ltr" className="num" value={String(f.start ?? "")} onChange={(e) => set("start", e.target.value)} placeholder="06:00" /></Field>
            <Field label="ساعت پایان"><Input dir="ltr" className="num" value={String(f.end ?? "")} onChange={(e) => set("end", e.target.value)} placeholder="14:00" /></Field>
          </div>
        )}
        {coll === "priorities" && (
          <Field label="سطح (۱ تا ۴)"><Select value={String(f.level ?? 2)} onChange={(e) => set("level", Number(e.target.value))}>{[1, 2, 3, 4].map((l) => <option key={l} value={l}>{fa(l)}</option>)}</Select></Field>
        )}
        {coll === "equipGroups" && (
          <Field label="آیکون گروه"><Select value={String(f.icon ?? "box")} onChange={(e) => set("icon", e.target.value)}>
            {["press", "robot", "compressor", "forklift", "boiler", "box", "gauge"].map((i) => <option key={i} value={i}>{i}</option>)}
          </Select></Field>
        )}
        {coll === "units" && (
          <>
            <Field label="مسئول واحد"><Input value={String(f.manager ?? "")} onChange={(e) => set("manager", e.target.value)} /></Field>
            <Field label="واحد بالادستی"><Select value={String(f.parentId ?? "")} onChange={(e) => set("parentId", e.target.value || null)}><option value="">—</option>
              {db.units.filter((u) => u.id !== id).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
          </>
        )}
        {err && <p className="rounded-lg bg-nok-50 px-3.5 py-2.5 text-[12.5px] font-bold text-nok-600">{err}</p>}
        <p className="rounded-lg bg-paper px-3.5 py-2.5 text-[11.5px] leading-6 text-ink-400">بعد از ذخیره، این مورد بلافاصله در فرم‌های مرتبط (تجهیز، اشخاص، چک‌لیست، گزارش‌ها) قابل انتخاب است.</p>
      </div>
    </Modal>
  );
}
