import { useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, Field, Input, Modal, PageHead, SearchInput, Select, StatusBadge, Tabs, Textarea, toast } from "../components/ui";
import { addEntity, audit, can, mutate, updateEntity, useDB } from "../lib/store";
import { byId, cx, fa, faDateTime, hash, normalizeFa, nowISO, personName, uid } from "../lib/utils";
import type { Person, User } from "../lib/types";
import { PERMS } from "../lib/types";

const PERM_FA: Record<string, string> = {
  "dashboard.view": "مشاهده داشبورد", "control.create": "ثبت کنترل روزانه", "control.complete": "تکمیل کنترل",
  "equipment.view": "مشاهده تجهیزات", "equipment.manage": "مدیریت تجهیزات", "checklist.manage": "مدیریت چک‌لیست‌ها",
  "master.manage": "مدیریت داده‌های پایه", "people.manage": "مدیریت اشخاص و کاربران", "reports.view": "مشاهده گزارش‌ها",
  "reports.export": "خروجی گزارش‌ها", "problems.manage": "رسیدگی به مشکلات", "audit.view": "مشاهده Audit", "backup.manage": "پشتیبان‌گیری",
};

export default function People() {
  const db = useDB();
  const [tab, setTab] = useState("persons");
  const [q, setQ] = useState("");
  const [editPerson, setEditPerson] = useState<Person | "new" | null>(null);
  const [editUser, setEditUser] = useState<User | "new" | null>(null);

  return (
    <div>
      <PageHead title="اشخاص و کاربران" sub="Person و User Account جدا هستند — حساب کاربری برای شخص اختیاری است" />
      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "persons", label: "اشخاص", icon: "users", badge: db.persons.length },
        { id: "users", label: "کاربران", icon: "user", badge: db.users.length },
        { id: "roles", label: "نقش‌ها و دسترسی‌ها", icon: "shield", badge: db.roles.length },
      ]} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {tab !== "roles" ? (
          <>
            <div className="w-full max-w-xs"><SearchInput value={q} onChange={setQ} placeholder="جستجو… (ی/ي و ک/ك و اعداد فارسی مهم نیست)" /></div>
            {can("people.manage") && tab === "persons" && <Btn onClick={() => setEditPerson("new")}><Icon n="plus" className="w-4.5 h-4.5" /> شخص جدید</Btn>}
            {can("people.manage") && tab === "users" && <Btn onClick={() => setEditUser("new")}><Icon n="plus" className="w-4.5 h-4.5" /> کاربر جدید</Btn>}
          </>
        ) : <p className="text-[12.5px] text-ink-500">نقش‌ها Dynamic هستند — تغییر دسترسی‌ها بلافاصله اعمال و در Audit ثبت می‌شود.</p>}
      </div>

      {tab === "persons" && (
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[760px] text-[12.5px]">
            <thead className="bg-paper text-[11px] text-ink-500">
              <tr>{["کد پرسنلی", "نام و نام‌خانوادگی", "سمت", "واحد", "گروه‌های کاری", "شیفت", "حساب کاربری", "وضعیت", ""].map((h, i) => <th key={i} className="px-4 py-3 text-start font-bold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {db.persons.filter((p) => !q || normalizeFa(`${p.firstName} ${p.lastName} ${p.personnelCode} ${p.position}`).includes(normalizeFa(q))).map((p) => {
                const hasUser = db.users.some((u) => u.personId === p.id);
                return (
                  <tr key={p.id} className="group transition-colors hover:bg-paper/70">
                    <td className="num px-4 py-3 font-bold text-steel-600">{fa(p.personnelCode)}</td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2.5 font-bold text-ink-900">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-900 text-[11px] font-bold text-brand-400">{p.firstName[0]}{p.lastName[0]}</span>
                        {p.firstName} {p.lastName}
                      </span>
                    </td>
                    <td className="px-4 py-3">{p.position || "—"}</td>
                    <td className="px-4 py-3">{byId(db.units, p.unitId)?.name || "—"}</td>
                    <td className="px-4 py-3"><span className="flex flex-wrap gap-1">{p.workGroupIds.map((w) => <Badge key={w} tone="steel">{byId(db.workGroups, w)?.name}</Badge>)}</span></td>
                    <td className="px-4 py-3">{byId(db.shifts, p.shiftId)?.name || "—"}</td>
                    <td className="px-4 py-3">{hasUser ? <Badge tone="ok">دارد</Badge> : <Badge>ندارد</Badge>}</td>
                    <td className="px-4 py-3"><StatusBadge s={p.status} /></td>
                    <td className="px-4 py-3">{can("people.manage") && <button className="rounded-lg p-2 text-ink-400 opacity-0 transition-opacity hover:bg-ink-100 group-hover:opacity-100" onClick={() => setEditPerson(p)}><Icon n="pencil" className="w-4 h-4" /></button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div className="mt-4 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {db.users.filter((u) => !q || normalizeFa(u.username).includes(normalizeFa(q)) || normalizeFa(personName(byId(db.persons, u.personId))).includes(normalizeFa(q))).map((u) => {
            const role = byId(db.roles, u.roleId);
            return (
              <div key={u.id} className="rounded-xl border border-line bg-card p-5 transition-all hover:border-brand-500/50 hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-900 text-brand-400"><Icon n="user" className="w-5 h-5" /></span>
                    <span><span className="num block text-[14px] font-extrabold text-ink-900" dir="ltr">@{u.username}</span>
                      <span className="block text-[11.5px] text-ink-400">{personName(byId(db.persons, u.personId)) || "بدون شخص متصل"}</span></span>
                  </span>
                  <StatusBadge s={u.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge tone="brand">{role?.name}</Badge>
                  <Badge tone="gray">{fa(role?.perms.length ?? 0)} دسترسی</Badge>
                  {u.failedLogins > 0 && <Badge tone="warn">{fa(u.failedLogins)} ورود ناموفق</Badge>}
                </div>
                <p className="num mt-3 text-[11px] text-ink-400">آخرین ورود: {u.lastLogin ? faDateTime(u.lastLogin) : "هنوز وارد نشده"}</p>
                {can("people.manage") && <Btn variant="outline" className="mt-3 w-full py-2 text-[12px]" onClick={() => setEditUser(u)}><Icon n="pencil" className="w-3.5 h-3.5" /> ویرایش / تغییر رمز</Btn>}
              </div>
            );
          })}
        </div>
      )}

      {tab === "roles" && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {db.roles.map((r) => (
            <Card key={r.id} title={<span className="flex items-center gap-2"><Icon n="shield" className="w-5 h-5 text-brand-600" />{r.name}</span>}
              action={<Badge tone="gray">{fa(db.users.filter((u) => u.roleId === r.id).length)} کاربر</Badge>}>
              <p className="mb-3 text-[12px] text-ink-400">{r.description}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {PERMS.map((p) => {
                  const on = r.perms.includes(p);
                  return (
                    <button key={p} disabled={!can("people.manage") || r.code === "admin"}
                      onClick={() => {
                        mutate((d) => { const rr = byId(d.roles, r.id)!; rr.perms = on ? rr.perms.filter((x) => x !== p) : [...rr.perms, p]; });
                        audit("PERMISSION_CHANGE", "Role", r.id, `${on ? "گرفتن" : "دادن"} دسترسی «${PERM_FA[p]}» ${on ? "از" : "به"} نقش ${r.name}`);
                        toast("دسترسی‌های نقش به‌روز شد.", "ok");
                      }}
                      className={cx("flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11.5px] font-bold transition-all active:scale-[0.98]",
                        on ? "border-ok-100 bg-ok-50 text-ok-700" : "border-line bg-white text-ink-400 hover:border-ink-200",
                        (r.code === "admin" || !can("people.manage")) && "cursor-not-allowed opacity-70")}>
                      <span className={cx("flex h-4 w-4 items-center justify-center rounded", on ? "bg-ok-500 text-white" : "border border-ink-200 bg-white")}>{on && <Icon n="check" className="w-3 h-3" sw={3} />}</span>
                      {PERM_FA[p]}
                    </button>
                  );
                })}
              </div>
              {r.code === "admin" && <p className="mt-3 text-[11px] text-ink-400">نقش مدیر سیستم همیشه همه دسترسی‌ها را دارد.</p>}
            </Card>
          ))}
        </div>
      )}

      {editPerson && <PersonForm initial={editPerson === "new" ? null : editPerson} onClose={() => setEditPerson(null)} />}
      {editUser && <UserForm initial={editUser === "new" ? null : editUser} onClose={() => setEditUser(null)} />}
    </div>
  );
}

function PersonForm({ initial, onClose }: { initial: Person | null; onClose: () => void }) {
  const db = useDB();
  const [f, setF] = useState<Person>(initial ? { ...initial } : {
    id: uid(), code: `P-${1000 + db.persons.length + 1}`, firstName: "", lastName: "", personnelCode: String(1000 + db.persons.length + 1),
    mobile: "", email: "", unitId: db.units[0]?.id ?? null, position: "", specialty: "", workGroupIds: [], shiftId: null,
    status: "active", skills: "", notes: "", pinHash: hash("1234"), createdAt: nowISO(), createdBy: "me",
  });
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const set = (k: keyof Person, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    if (!f.firstName.trim() || !f.lastName.trim()) { setErr("نام و نام خانوادگی الزامی است."); return; }
    if (db.persons.some((p) => p.id !== f.id && p.personnelCode === f.personnelCode)) { setErr("کد پرسنلی تکراری است."); return; }
    const payload = pin ? { ...f, pinHash: hash(pin) } : f;
    if (initial) { updateEntity("persons", f.id, payload, `شخص «${personName(f)}»`); toast("شخص ویرایش شد.", "ok"); }
    else { addEntity("persons", payload, `شخص «${personName(f)}»`); toast("شخص ایجاد شد — با رمز شناسایی می‌تواند در کنترل روزانه شناسایی شود.", "ok"); }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش ${personName(initial)}` : "شخص جدید"} w="max-w-2xl"
      footer={<><Btn onClick={save}><Icon n="check" className="w-4 h-4" /> ذخیره شخص</Btn><Btn variant="ghost" onClick={onClose}>انصراف</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام" required><Input value={f.firstName} onChange={(e) => set("firstName", e.target.value)} /></Field>
        <Field label="نام خانوادگی" required><Input value={f.lastName} onChange={(e) => set("lastName", e.target.value)} /></Field>
        <Field label="کد پرسنلی" required><Input className="num" value={f.personnelCode} onChange={(e) => set("personnelCode", e.target.value)} dir="ltr" /></Field>
        <Field label="موبایل"><Input className="num" value={f.mobile} onChange={(e) => set("mobile", e.target.value)} dir="ltr" /></Field>
        <Field label="واحد"><Select value={f.unitId || ""} onChange={(e) => set("unitId", e.target.value || null)}><option value="">—</option>{db.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        <Field label="شیفت"><Select value={f.shiftId || ""} onChange={(e) => set("shiftId", e.target.value || null)}><option value="">—</option>{db.shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="سمت"><Input value={f.position} onChange={(e) => set("position", e.target.value)} placeholder="بازرس فنی" /></Field>
        <Field label="تخصص"><Input value={f.specialty} onChange={(e) => set("specialty", e.target.value)} placeholder="هیدرولیک" /></Field>
        <Field label="رمز شناسایی (PIN)" hint={initial ? "برای تغییر، رمز جدید ۴ رقمی بزنید — خالی یعنی بدون تغییر" : "پیش‌فرض: 1234"}>
          <Input className="num" dir="ltr" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/[^0-9۰-۹]/g, ""))} placeholder="****" />
        </Field>
        <Field label="مهارت‌ها"><Input value={f.skills} onChange={(e) => set("skills", e.target.value)} /></Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[12.5px] font-semibold text-ink-600">گروه‌های کاری (چندتایی)</p>
          <div className="flex flex-wrap gap-2">
            {db.workGroups.map((w) => {
              const on = f.workGroupIds.includes(w.id);
              return (
                <button key={w.id} type="button" onClick={() => set("workGroupIds", on ? f.workGroupIds.filter((x) => x !== w.id) : [...f.workGroupIds, w.id])}
                  className={cx("rounded-lg border px-3.5 py-2 text-[12px] font-bold transition-all active:scale-[0.97]", on ? "border-brand-500 bg-brand-500/15 text-brand-700" : "border-line bg-white text-ink-500 hover:border-ink-300")}>
                  {on ? "✓ " : ""}{w.name}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="توضیحات" className="sm:col-span-2"><Textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        {err && <p className="sm:col-span-2 rounded-lg bg-nok-50 px-3.5 py-2.5 text-[12.5px] font-bold text-nok-600">{err}</p>}
      </div>
    </Modal>
  );
}

function UserForm({ initial, onClose }: { initial: User | null; onClose: () => void }) {
  const db = useDB();
  const [f, setF] = useState<User>(initial ? { ...initial } : {
    id: uid(), username: "", passwordHash: "", personId: null, roleId: db.roles[2]?.id || db.roles[0].id,
    status: "active", lastLogin: null, failedLogins: 0, passwordChangedAt: nowISO(), createdAt: nowISO(),
  });
  const [pass, setPass] = useState("");
  const [err, setErr] = useState("");
  const set = (k: keyof User, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    if (!f.username.trim()) { setErr("نام کاربری الزامی است."); return; }
    if (db.users.some((u) => u.id !== f.id && normalizeFa(u.username) === normalizeFa(f.username))) { setErr("نام کاربری تکراری است."); return; }
    if (!initial && pass.length < 4) { setErr("رمز عبور حداقل ۴ کاراکتر باشد."); return; }
    if (initial && pass && pass.length < 4) { setErr("رمز جدید حداقل ۴ کاراکتر باشد."); return; }
    const payload = { ...f, passwordHash: pass ? hash(pass) : f.passwordHash, passwordChangedAt: pass ? nowISO() : f.passwordChangedAt, failedLogins: pass ? 0 : f.failedLogins };
    if (initial) { updateEntity("users", f.id, payload, `کاربر @${f.username}`); if (pass) audit("PASSWORD_CHANGE", "User", f.id, `تغییر رمز کاربر @${f.username}`); toast("کاربر ویرایش شد.", "ok"); }
    else { addEntity("users", payload, `کاربر @${f.username}`); toast("کاربر ایجاد شد — رمز به‌صورت هش ذخیره شد.", "ok"); }
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش @${initial.username}` : "کاربر جدید"} w="max-w-lg"
      footer={<><Btn onClick={save}><Icon n="check" className="w-4 h-4" /> ذخیره کاربر</Btn><Btn variant="ghost" onClick={onClose}>انصراف</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام کاربری" required><Input dir="ltr" value={f.username} onChange={(e) => set("username", e.target.value)} /></Field>
        <Field label={initial ? "رمز جدید (خالی = بدون تغییر)" : "رمز عبور"} required={!initial}><Input dir="ltr" type="password" value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
        <Field label="شخص متصل" hint="اختیاری — اتصال User به Person"><Select value={f.personId || ""} onChange={(e) => set("personId", e.target.value || null)}><option value="">بدون شخص</option>{db.persons.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}</Select></Field>
        <Field label="نقش"><Select value={f.roleId} onChange={(e) => set("roleId", e.target.value)}>{db.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
        <Field label="وضعیت"><Select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="active">فعال</option><option value="inactive">غیرفعال</option></Select></Field>
        {err && <p className="sm:col-span-2 rounded-lg bg-nok-50 px-3.5 py-2.5 text-[12.5px] font-bold text-nok-600">{err}</p>}
        <p className="sm:col-span-2 rounded-lg bg-paper px-3.5 py-2.5 text-[11.5px] leading-6 text-ink-400">رمز عبور هرگز به‌صورت Plain Text ذخیره نمی‌شود — فقط هش آن نگه‌داری می‌شود.</p>
      </div>
    </Modal>
  );
}
