import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./components/icons";
import { Badge, Btn, Field, Input, Modal, Toasts, toast } from "./components/ui";
import { audit, can, currentUser, logout, mutate, useDB } from "./lib/store";
import { byId, cx, fa, faDate, hash, jToday, normalizeFa, nowHM, personName } from "./lib/utils";
import Login from "./pages/Login";
import Dashboard, { type NavFn } from "./pages/Dashboard";
import ControlHome from "./pages/ControlHome";
import Runner from "./pages/Runner";
import { EquipmentList, Equipment360 } from "./pages/Equipment";
import Checklists from "./pages/Checklists";
import MasterData from "./pages/MasterData";
import People from "./pages/People";
import Reports from "./pages/Reports";
import Problems from "./pages/Problems";
import Audit from "./pages/Audit";

const NAV = [
  { group: "عملیات", items: [
    { id: "dashboard", label: "داشبورد", icon: "dashboard", perm: "dashboard.view" },
    { id: "control", label: "کنترل روزانه", icon: "clipboard", perm: "control.create" },
  ]},
  { group: "مدیریت فنی", items: [
    { id: "equipment", label: "تجهیزات", icon: "box", perm: "equipment.view" },
    { id: "problems", label: "مسائل و NOK", icon: "wrench", perm: "problems.manage" },
    { id: "checklists", label: "چک‌لیست‌ها", icon: "list", perm: "checklist.manage" },
  ]},
  { group: "سیستم", items: [
    { id: "reports", label: "گزارش‌ها", icon: "chart", perm: "reports.view" },
    { id: "master", label: "داده‌های پایه", icon: "layers", perm: "master.manage" },
    { id: "people", label: "اشخاص و کاربران", icon: "users", perm: "people.manage" },
    { id: "audit", label: "Audit و پشتیبان", icon: "shield", perm: "audit.view" },
  ]},
];

const TITLES: Record<string, string> = {
  dashboard: "داشبورد", control: "کنترل روزانه", runner: "اجرای چک‌لیست", equipment: "تجهیزات", eq: "نمای ۳۶۰ تجهیز",
  checklists: "چک‌لیست‌ها", master: "داده‌های پایه", people: "اشخاص و کاربران", reports: "گزارش‌ها", problems: "مسائل", audit: "Audit",
};

export default function App() {
  const db = useDB();
  const user = currentUser();
  const [route, setRoute] = useState<{ page: string; params?: Record<string, string> }>({ page: "dashboard" });
  const [online, setOnline] = useState(navigator.onLine);
  const [drawer, setDrawer] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [passModal, setPassModal] = useState(false);
  const [q, setQ] = useState("");
  const [tick, setTick] = useState(nowHM());
  const searchRef = useRef<HTMLDivElement>(null);

  const nav: NavFn = (page, params) => { setRoute({ page, params }); setDrawer(false); window.scrollTo({ top: 0 }); };

  useEffect(() => {
    const on = () => { setOnline(true); toast("اتصال اینترنت برقرار شد — اطلاعات همگام‌سازی شد.", "ok"); };
    const off = () => { setOnline(false); toast("اتصال اینترنت قطع است — اطلاعات به‌صورت موقت در دستگاه ذخیره می‌شود.", "warn"); };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const t = setInterval(() => setTick(nowHM()), 15000);
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(t); };
  }, []);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (searchRef.current && !searchRef.current.contains(e.target as Node)) setQ(""); };
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, []);

  /* اگر نشست حذف شد، به login برگرد */
  useEffect(() => { if (!db.session) setRoute({ page: "dashboard" }); }, [db.session]);

  const results = useMemo(() => {
    const n = normalizeFa(q);
    if (n.length < 2) return null;
    return {
      equipment: db.equipment.filter((e) => [e.name, e.code, e.barcode, e.serialNumber].some((s) => normalizeFa(s).includes(n))).slice(0, 5),
      persons: db.persons.filter((p) => normalizeFa(`${p.firstName} ${p.lastName} ${p.personnelCode}`).includes(n)).slice(0, 4),
      controls: db.controls.filter((c) => normalizeFa(c.controlNo).includes(n)).slice(0, 4),
      problems: db.problems.filter((p) => normalizeFa(`${p.code} ${p.description} ${p.itemTitle}`).includes(n)).slice(0, 4),
    };
  }, [q, db]);

  if (!db.session || !user) return <><Login /><Toasts /></>;

  const person = byId(db.persons, user.personId);
  const role = byId(db.roles, user.roleId);
  const allowed = (perm: string) => can(perm);
  const activePage = route.page === "runner" || route.page === "eq" ? (route.page === "runner" ? "control" : "equipment") : route.page;

  return (
    <div className="flex min-h-screen">
      {/* ---------- Sidebar ---------- */}
      <aside className={cx("no-print fixed inset-y-0 right-0 z-[60] flex w-[248px] flex-col bg-ink-900 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0", drawer ? "translate-x-0" : "translate-x-full lg:translate-x-0")}>
        <div className="hazard h-1.5 shrink-0" />
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-ink-900"><Icon n="gauge" className="w-5.5 h-5.5" sw={2} /></span>
          <div>
            <p className="font-display text-lg leading-none text-white">NDEIS</p>
            <p className="mt-1 text-[9.5px] font-semibold tracking-wide text-ink-400">کنترل روزانه تجهیزات NIPCO</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV.map((g) => {
            const items = g.items.filter((i) => allowed(i.perm));
            if (!items.length) return null;
            return (
              <div key={g.group} className="mt-4">
                <p className="mb-1.5 px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{g.group}</p>
                {items.map((i) => (
                  <button key={i.id} onClick={() => nav(i.id)}
                    className={cx("group mb-0.5 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold transition-all duration-150",
                      activePage === i.id ? "bg-brand-500 text-ink-900 shadow-lg shadow-brand-500/20" : "text-ink-300 hover:bg-ink-800 hover:text-white")}>
                    <Icon n={i.icon} className="w-4.5 h-4.5" />
                    {i.label}
                    {i.id === "problems" && db.problems.filter((p) => p.status !== "resolved").length > 0 && (
                      <span className={cx("num ms-auto rounded-md px-1.5 py-0.5 text-[10px] font-bold", activePage === i.id ? "bg-ink-900 text-brand-400" : "bg-nok-500 text-white")}>
                        {fa(db.problems.filter((p) => p.status !== "resolved").length)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="border-t border-ink-800 p-3.5">
          <div className="flex items-center gap-3 rounded-xl bg-ink-850 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500/15 font-display text-base text-brand-400">{person ? person.firstName[0] : user.username[0].toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-bold text-white">{person ? personName(person) : user.username}</p>
              <p className="truncate text-[10.5px] text-ink-400">{role?.name}</p>
            </div>
            <button onClick={logout} title="خروج" className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-nok-500/15 hover:text-nok-500"><Icon n="logout" className="w-4.5 h-4.5" /></button>
          </div>
        </div>
      </aside>
      {drawer && <div className="fixed inset-0 z-[55] bg-ink-950/50 lg:hidden no-print" onClick={() => setDrawer(false)} />}

      {/* ---------- Main ---------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur">
          {!online && (
            <div className="flex items-center justify-center gap-2 bg-warn-500 px-4 py-1.5 text-[11.5px] font-bold text-white">
              <Icon n="wifiOff" className="w-4 h-4" /> آفلاین — اطلاعات به‌صورت موقت روی دستگاه ذخیره می‌شود و پس از اتصال همگام خواهد شد
            </div>
          )}
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 lg:hidden" onClick={() => setDrawer(true)}><Icon n="list" className="w-5 h-5" /></button>
            <h2 className="font-display text-lg text-ink-900">{TITLES[route.page] || ""}</h2>
            <span className="num hidden rounded-lg bg-paper px-3 py-1.5 text-[11px] font-bold text-ink-500 md:block">{faDate(jToday())}</span>

            {/* جستجوی سراسری */}
            <div className="relative ms-auto w-full max-w-[300px]" ref={searchRef}>
              <Icon n="search" className="absolute right-3 top-1/2 w-4 h-4 -translate-y-1/2 text-ink-300" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجوی سراسری…"
                className="w-full rounded-xl border border-line bg-paper py-2 pr-9 pl-3 text-[12.5px] transition-all focus:border-brand-500 focus:bg-white" />
              {results && (
                <div className="anim-pop absolute mt-2 w-full overflow-hidden rounded-xl border border-line bg-card shadow-2xl">
                  {results.equipment.map((e) => (
                    <button key={e.id} onClick={() => { nav("eq", { id: e.id }); setQ(""); }} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-start text-[12.5px] hover:bg-paper">
                      <Icon n="box" className="w-4 h-4 text-brand-600" /><span className="flex-1 font-bold text-ink-800">{e.name}</span><span className="num text-[10px] text-ink-400">{e.barcode}</span>
                    </button>
                  ))}
                  {results.controls.map((c) => (
                    <button key={c.id} onClick={() => { nav(c.status === "completed" ? "eq" : "runner", { id: c.status === "completed" ? c.equipmentId : c.id }); setQ(""); }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-start text-[12.5px] hover:bg-paper">
                      <Icon n="clipboard" className="w-4 h-4 text-steel-500" /><span className="flex-1 font-bold text-ink-800">{c.controlNo}</span><span className="text-[10px] text-ink-400">{byId(db.equipment, c.equipmentId)?.name}</span>
                    </button>
                  ))}
                  {results.persons.map((p) => (
                    <button key={p.id} onClick={() => { nav("people"); setQ(""); }} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-start text-[12.5px] hover:bg-paper">
                      <Icon n="user" className="w-4 h-4 text-ok-600" /><span className="flex-1 font-bold text-ink-800">{p.firstName} {p.lastName}</span><span className="num text-[10px] text-ink-400">{fa(p.personnelCode)}</span>
                    </button>
                  ))}
                  {results.problems.map((p) => (
                    <button key={p.id} onClick={() => { nav("problems"); setQ(""); }} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-start text-[12.5px] hover:bg-paper">
                      <Icon n="wrench" className="w-4 h-4 text-nok-500" /><span className="flex-1 truncate font-bold text-ink-800">{p.itemTitle}</span><span className="num text-[10px] text-ink-400">{p.code}</span>
                    </button>
                  ))}
                  {!results.equipment.length && !results.persons.length && !results.controls.length && !results.problems.length && (
                    <p className="px-4 py-4 text-center text-[12px] text-ink-400">نتیجه‌ای پیدا نشد.</p>
                  )}
                </div>
              )}
            </div>

            <span className={cx("hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold sm:flex", online ? "bg-ok-50 text-ok-700" : "bg-warn-50 text-warn-600")}>
              <Icon n={online ? "wifi" : "wifiOff"} className="w-3.5 h-3.5" /> {online ? "آنلاین" : "آفلاین"}
            </span>
            <span className="num hidden rounded-lg bg-ink-900 px-3 py-1.5 text-[11.5px] font-bold text-brand-400 sm:block">{fa(tick)}</span>

            <div className="relative">
              <button onClick={() => setUserMenu(!userMenu)} className="flex items-center gap-2 rounded-xl border border-line bg-white px-2 py-1.5 transition-colors hover:border-brand-500">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink-900 font-display text-sm text-brand-400">{person ? person.firstName[0] : user.username[0].toUpperCase()}</span>
                <Icon n="chevronD" className="w-3.5 h-3.5 text-ink-400" />
              </button>
              {userMenu && (
                <div className="anim-pop absolute left-0 mt-2 w-52 overflow-hidden rounded-xl border border-line bg-card shadow-2xl">
                  <div className="border-b border-line px-4 py-3">
                    <p className="text-[12.5px] font-extrabold text-ink-900">{person ? personName(person) : user.username}</p>
                    <p className="num text-[10.5px] text-ink-400" dir="ltr">@{user.username} — {role?.name}</p>
                  </div>
                  <button className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[12.5px] font-bold text-ink-700 hover:bg-paper" onClick={() => { setPassModal(true); setUserMenu(false); }}><Icon n="key" className="w-4 h-4" /> تغییر رمز عبور</button>
                  <button className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[12.5px] font-bold text-nok-600 hover:bg-nok-50" onClick={() => { setUserMenu(false); logout(); }}><Icon n="logout" className="w-4 h-4" /> خروج از سامانه</button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div key={route.page + (route.params?.id || "")} className="anim-fade mx-auto max-w-[1400px]">
            {route.page === "dashboard" && allowed("dashboard.view") && <Dashboard nav={nav} />}
            {route.page === "control" && <ControlHome nav={nav} startId={route.params?.start} />}
            {route.page === "runner" && route.params?.id && <Runner id={route.params.id} nav={nav} />}
            {route.page === "equipment" && allowed("equipment.view") && <EquipmentList nav={nav} />}
            {route.page === "eq" && route.params?.id && allowed("equipment.view") && <Equipment360 id={route.params.id} nav={nav} />}
            {route.page === "checklists" && allowed("checklist.manage") && <Checklists nav={nav} />}
            {route.page === "master" && allowed("master.manage") && <MasterData />}
            {route.page === "people" && allowed("people.manage") && <People />}
            {route.page === "reports" && allowed("reports.view") && <Reports nav={nav} />}
            {route.page === "problems" && allowed("problems.manage") && <Problems nav={nav} />}
            {route.page === "audit" && allowed("audit.view") && <Audit />}
          </div>
        </main>

        {/* Mobile bottom nav */}
        <nav className="no-print sticky bottom-0 z-40 grid grid-cols-4 border-t border-line bg-card/95 backdrop-blur lg:hidden">
          {[
            { id: "dashboard", icon: "dashboard", label: "داشبورد" },
            { id: "control", icon: "clipboard", label: "کنترل" },
            { id: "equipment", icon: "box", label: "تجهیزات" },
            { id: "reports", icon: "chart", label: "گزارش‌ها" },
          ].filter((i) => allowed(i.id === "dashboard" ? "dashboard.view" : i.id === "control" ? "control.create" : i.id === "equipment" ? "equipment.view" : "reports.view")).map((i) => (
            <button key={i.id} onClick={() => nav(i.id)} className={cx("flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold transition-colors", activePage === i.id ? "text-brand-600" : "text-ink-400")}>
              <Icon n={i.icon} className="w-5 h-5" />{i.label}
              {activePage === i.id && <span className="h-1 w-6 rounded-full bg-brand-500" />}
            </button>
          ))}
        </nav>
      </div>

      <PasswordModal open={passModal} onClose={() => setPassModal(false)} userId={user.id} username={user.username} currentHash={user.passwordHash} />
      <Toasts />
    </div>
  );
}

/* ---------------- تغییر رمز ---------------- */
function PasswordModal({ open, onClose, userId, username, currentHash }: { open: boolean; onClose: () => void; userId: string; username: string; currentHash: string }) {
  const [oldP, setOldP] = useState("");
  const [newP, setNewP] = useState("");
  const [err, setErr] = useState("");
  return (
    <Modal open={open} onClose={() => { onClose(); setErr(""); setOldP(""); setNewP(""); }} title="تغییر رمز عبور" w="max-w-sm"
      footer={<>
        <Btn onClick={() => {
          if (hash(oldP) !== currentHash) { setErr("رمز فعلی اشتباه است."); return; }
          if (newP.length < 4) { setErr("رمز جدید حداقل ۴ کاراکتر باشد."); return; }
          mutate((d) => { const u = byId(d.users, userId)!; u.passwordHash = hash(newP); u.passwordChangedAt = new Date().toISOString(); u.failedLogins = 0; });
          audit("PASSWORD_CHANGE", "User", userId, `تغییر رمز عبور کاربر @${username}`);
          toast("رمز عبور تغییر کرد.", "ok");
          onClose(); setOldP(""); setNewP(""); setErr("");
        }}><Icon n="check" className="w-4 h-4" /> ذخیره</Btn>
        <Btn variant="ghost" onClick={onClose}>انصراف</Btn>
      </>}>
      <div className="space-y-4">
        <Field label="رمز فعلی" required><Input type="password" dir="ltr" value={oldP} onChange={(e) => setOldP(e.target.value)} /></Field>
        <Field label="رمز جدید" required hint="حداقل ۴ کاراکتر — به‌صورت هش ذخیره می‌شود"><Input type="password" dir="ltr" value={newP} onChange={(e) => setNewP(e.target.value)} /></Field>
        {err && <p className="rounded-lg bg-nok-50 px-3.5 py-2.5 text-[12.5px] font-bold text-nok-600">{err}</p>}
      </div>
    </Modal>
  );
}
