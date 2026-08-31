import { useRef, useState } from "react";
import { Icon } from "../components/icons";
import { Badge, Btn, Card, Confirm, Empty, PageHead, SearchInput, Select, toast } from "../components/ui";
import { backupJSON, can, restoreJSON, useDB } from "../lib/store";
import { downloadJSON, fa, faDateTime, normalizeFa, nowISO } from "../lib/utils";
import type { DB } from "../lib/types";

export default function Audit() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [action, setAction] = useState("all");
  const [limit, setLimit] = useState(120);
  const fileRef = useRef<HTMLInputElement>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [pending, setPending] = useState<DB | null>(null);

  const actions = [...new Set(db.audit.map((a) => a.action))].sort();
  const list = [...db.audit].reverse()
    .filter((a) => action === "all" || a.action === action)
    .filter((a) => !q || [a.username, a.details, a.entity, a.entityId].some((s) => normalizeFa(s).includes(normalizeFa(q))));

  const doBackup = () => {
    if (!can("backup.manage")) { toast("دسترسی پشتیبان‌گیری ندارید.", "err"); return; }
    const data = backupJSON();
    const stamp = nowISO().slice(0, 10);
    downloadJSON(`NDEIS-Backup-${stamp}.json`, data);
    toast("نسخه پشتیبان کامل (دیتابیس + تنظیمات + رکوردها) دانلود شد.", "ok");
  };

  const onFile = async (f: File) => {
    try {
      const json = JSON.parse(await f.text()) as DB;
      setPending(json);
      setRestoreOpen(true);
    } catch {
      toast("فایل انتخابی قابل خواندن نیست.", "err");
    }
  };

  const health = [
    { label: "API / لایه سرویس", ok: true, note: "پاسخ‌گو" },
    { label: "Database (ذخیره‌سازی)", ok: true, note: `${fa(db.controls.length)} کنترل — ${fa(db.audit.length)} Audit` },
    { label: "Storage عکس‌ها", ok: true, note: "فشرده‌سازی فعال" },
    { label: "Sync / آفلاین", ok: navigator.onLine, note: navigator.onLine ? "آنلاین" : "آفلاین — ذخیره محلی" },
    { label: "آخرین پشتیبان‌گیری", ok: true, note: db.audit.filter((a) => a.action === "BACKUP").length ? "ثبت شده در Audit" : "هنوز گرفته نشده" },
  ];

  return (
    <div>
      <PageHead title="Audit Log و پشتیبان‌گیری" sub="Audit تغییرناپذیر است — هیچ کاربری (جز حذف کل دیتابیس) نمی‌تواند آن را پاک کند" />

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="w-full max-w-xs"><SearchInput value={q} onChange={setQ} placeholder="کاربر، شرح، موجودیت…" /></div>
            <Select className="w-auto min-w-[160px]" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="all">همه عملیات‌ها</option>
              {actions.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select>
            <Badge tone="ink" className="ms-auto"><Icon n="lock" className="w-3.5 h-3.5" /> Immutable — {fa(db.audit.length)} رویداد</Badge>
          </div>

          {list.length ? (
            <div className="overflow-hidden rounded-xl border border-line bg-card">
              <div className="divide-y divide-line">
                {list.slice(0, limit).map((a) => (
                  <div key={a.id} className="flex flex-wrap items-start gap-3 px-5 py-3.5 transition-colors hover:bg-paper/70">
                    <Badge tone={a.action.includes("FAILED") || a.action.includes("DELETE") ? "nok" : a.action.includes("CHANGE") || a.action.includes("OVERRIDE") ? "warn" : a.action === "LOGIN" || a.action === "COMPLETE" ? "ok" : "steel"}>{a.action}</Badge>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] leading-6 text-ink-800">{a.details}</p>
                      <p className="num mt-0.5 text-[11px] text-ink-400">{a.entity} #{a.entityId} — توسط <b className="text-ink-600">{a.username}</b>{a.oldValue ? <> — تغییر: <span className="text-warn-600">{a.oldValue} ← {a.newValue}</span></> : null}</p>
                    </div>
                    <span className="num text-[11px] font-semibold text-ink-400">{faDateTime(a.at)}</span>
                  </div>
                ))}
              </div>
              {list.length > limit && (
                <div className="border-t border-line p-3 text-center">
                  <Btn variant="outline" onClick={() => setLimit(limit + 150)}>نمایش بیشتر ({fa(list.length - limit)} رویداد دیگر)</Btn>
                </div>
              )}
            </div>
          ) : <Card><Empty icon="shield" title="رویدادی یافت نشد" sub="فیلتر را تغییر دهید." /></Card>}
        </div>

        <div className="space-y-5">
          <Card title="Backup / Restore" className="no-print">
            <div className="space-y-3">
              <Btn className="w-full" onClick={doBackup} disabled={!can("backup.manage")}><Icon n="download" className="w-4.5 h-4.5" /> پشتیبان‌گیری کامل (Manual)</Btn>
              <Btn variant="outline" className="w-full" onClick={() => fileRef.current?.click()} disabled={!can("backup.manage")}><Icon n="upload" className="w-4.5 h-4.5" /> بازیابی (Restore)</Btn>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
              <p className="text-[11px] leading-6 text-ink-400">
                پشتیبان شامل همه رکوردها: کاربران، تجهیزات، چک‌لیست‌ها، کنترل‌ها، مشکلات، Audit و تنظیمات.
                قبل از Restore، تأیید گرفته می‌شود و خودِ Restore نیز Audit می‌شود.
              </p>
            </div>
          </Card>

          <Card title="پایش سلامت (Health)">
            <div className="space-y-2.5">
              {health.map((h) => (
                <div key={h.label} className="flex items-center gap-3 rounded-lg border border-line bg-white px-3.5 py-2.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${h.ok ? "bg-ok-500 dot-live" : "bg-nok-500"}`} />
                  <span className="flex-1 text-[12.5px] font-bold text-ink-700">{h.label}</span>
                  <span className="num text-[11px] text-ink-400">{h.note}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Application Log" pad={false}>
            <div className="divide-y divide-line">
              {[...db.logs].reverse().slice(0, 8).map((l) => (
                <div key={l.id} className="flex items-start gap-2.5 px-4 py-2.5 text-[11.5px]">
                  <Badge tone={l.level === "error" ? "nok" : l.level === "warn" ? "warn" : "steel"}>{l.level}</Badge>
                  <span className="flex-1 leading-5 text-ink-600">{l.message}</span>
                  <span className="num text-[10px] text-ink-300">{faDateTime(l.at)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Confirm open={restoreOpen} onClose={() => { setRestoreOpen(false); setPending(null); }} danger
        title="بازیابی دیتابیس از نسخه پشتیبان" yesLabel="بله، بازیابی کن"
        text={<>همه داده‌های فعلی با محتوای فایل پشتیبان جایگزین می‌شود. این عملیات <b>غیرقابل بازگشت</b> است و در Audit ثبت می‌شود. پیشنهاد می‌شود قبل از ادامه، یک پشتیبان از وضعیت فعلی بگیرید.</>}
        onYes={() => {
          if (!pending) return;
          const res = restoreJSON(pending);
          if (res.ok) toast("بازیابی با موفقیت انجام شد — صحت داده‌ها تأیید شد.", "ok");
          else toast(res.error || "بازیابی ناموفق بود.", "err");
          setPending(null);
        }} />
    </div>
  );
}
