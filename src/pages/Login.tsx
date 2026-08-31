import { useEffect, useState } from "react";
import { Icon } from "../components/icons";
import { Btn, toast } from "../components/ui";
import { login, useDB, audit } from "../lib/store";
import { fa, faDate, jToday, jWeekday, nowHM } from "../lib/utils";

export default function Login() {
  const db = useDB();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(nowHM());
  useEffect(() => { const t = setInterval(() => setTick(nowHM()), 20000); return () => clearInterval(t); }, []);

  const submit = () => {
    setError("");
    if (!username.trim() || !password) { setError("نام کاربری و رمز عبور را وارد کنید."); return; }
    setLoading(true);
    setTimeout(() => {
      const res = login(username, password);
      setLoading(false);
      if (!res.ok) { setError(res.error || "ورود انجام نشد."); toast(res.error || "ورود ناموفق", "err"); return; }
      toast("ورود موفق — خوش آمدید", "ok");
    }, 450);
  };

  const quick = [
    { u: "admin", p: "admin123", label: "مدیر سیستم" },
    { u: "supervisor", p: "1234", label: "سرپرست" },
    { u: "inspector", p: "1234", label: "بازرس" },
    { u: "viewer", p: "1234", label: "مشاهده‌کننده" },
  ];

  return (
    <div className="flex min-h-screen">
      {/* پنل برند */}
      <div className="blueprint relative hidden w-[46%] flex-col justify-between overflow-hidden bg-ink-900 p-10 lg:flex">
        <div className="grid-dark absolute inset-0" />
        <div className="hazard absolute inset-x-0 top-0 h-2.5" />
        <div className="relative">
          <div className="flex items-center gap-3.5">
            <span className="flex h-13 w-13 items-center justify-center rounded-xl bg-brand-500 text-ink-900 shadow-lg shadow-brand-500/30">
              <Icon n="gauge" className="w-7 h-7" sw={2} />
            </span>
            <div>
              <p className="font-display text-2xl leading-none text-white">NDEIS</p>
              <p className="mt-1 text-[11px] font-semibold tracking-wide text-ink-300">NIPCO Daily Equipment Inspection System</p>
            </div>
          </div>
          <h1 className="font-display mt-14 max-w-md text-[42px] leading-[1.35] text-white">
            سامانه <span className="text-brand-400">کنترل روزانه</span> تجهیزات
          </h1>
          <p className="mt-4 max-w-sm text-[13.5px] leading-7 text-ink-300">
            اسکن بارکد تجهیز، اجرای چک‌لیست، ثبت OK / NOK با عکس و شرح مشکل، ساعت کارکرد، امضا — و مشاهده زنده داشبورد و گزارش‌ها. همه‌چیز برای تبلت و محیط صنعتی.
          </p>
          <div className="mt-10 grid max-w-md grid-cols-3 gap-3">
            {[
              { icon: "scan", t: "شناسایی با QR / بارکد" },
              { icon: "clipboard", t: "چک‌لیست پویا" },
              { icon: "wifiOff", t: "کارکرد آفلاین و PWA" },
            ].map((x, i) => (
              <div key={i} className="rounded-xl border border-ink-700 bg-ink-850/80 p-3.5 transition-colors hover:border-brand-500/50">
                <Icon n={x.icon} className="w-5 h-5 text-brand-400" />
                <p className="mt-2 text-[11.5px] font-semibold leading-5 text-ink-200">{x.t}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex items-center justify-between text-[11.5px] text-ink-400">
          <span>{fa(jWeekday(jToday()))} — {faDate(jToday())}</span>
          <span className="num flex items-center gap-2 text-brand-400"><span className="h-2 w-2 rounded-full bg-ok-500 dot-live" /> سرور متصل — {fa(tick)}</span>
        </div>
      </div>

      {/* فرم ورود */}
      <div className="flex flex-1 items-center justify-center bg-paper p-6">
        <div className="anim-fade-up w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-900 text-brand-400"><Icon n="gauge" className="w-6 h-6" sw={2} /></span>
            <div>
              <p className="font-display text-xl leading-none text-ink-900">NDEIS</p>
              <p className="mt-0.5 text-[10.5px] text-ink-400">کنترل روزانه تجهیزات NIPCO</p>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card p-7 shadow-xl shadow-ink-900/[0.05]">
            <h2 className="font-display text-[26px] text-ink-900">ورود به سامانه</h2>
            <p className="mt-1 text-[12.5px] text-ink-400">{db.company.name} — {db.company.site} — فقط Daily Control</p>

            <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-bold text-ink-600">نام کاربری</span>
                <div className="relative">
                  <Icon n="user" className="absolute right-3.5 top-1/2 w-4.5 h-4.5 -translate-y-1/2 text-ink-300" />
                  <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username"
                    className="w-full rounded-lg border border-linedark bg-white py-3 pr-10 pl-3.5 text-[14px] focus:border-brand-500" placeholder="admin" />
                </div>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-bold text-ink-600">رمز عبور</span>
                <div className="relative">
                  <Icon n="lock" className="absolute right-3.5 top-1/2 w-4.5 h-4.5 -translate-y-1/2 text-ink-300" />
                  <input type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
                    className="w-full rounded-lg border border-linedark bg-white py-3 pr-10 pl-11 text-[14px] focus:border-brand-500" placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300 hover:text-ink-600">
                    <Icon n="eye" className="w-4.5 h-4.5" />
                  </button>
                </div>
              </label>

              {error && (
                <div className="anim-pop flex items-start gap-2.5 rounded-lg border border-nok-100 bg-nok-50 px-3.5 py-3 text-[12.5px] font-semibold leading-6 text-nok-700">
                  <Icon n="alert" className="mt-0.5 w-4.5 h-4.5 shrink-0" /> {error}
                </div>
              )}

              <Btn type="submit" className="w-full py-3 text-[14.5px]" disabled={loading}>
                {loading ? <><Icon n="sync" className="w-4.5 h-4.5 animate-spin" /> در حال بررسی…</> : <><Icon n="key" className="w-4.5 h-4.5" /> ورود به سامانه</>}
              </Btn>
            </form>

            <div className="mt-6 border-t border-dashed border-linedark pt-4">
              <p className="mb-2.5 text-[11px] font-bold text-ink-400">ورود سریع آزمایشی (رمز به‌صورت خودکار وارد می‌شود):</p>
              <div className="grid grid-cols-2 gap-2">
                {quick.map((q) => (
                  <button key={q.u} onClick={() => { setUsername(q.u); setPassword(q.p); setError(""); }}
                    className="flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2.5 text-[12px] font-bold text-ink-600 transition-all hover:border-brand-500 hover:text-ink-900 active:scale-[0.98]">
                    {q.label}
                    <Icon n="arrowL" className="w-3.5 h-3.5 text-brand-600" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[11px] leading-6 text-ink-400">
            ورودهای ناموفق ثبت می‌شوند — پس از ۵ تلاش، حساب قفل می‌شود.
            <button className="mx-1 font-bold text-steel-600 hover:underline" onClick={() => audit("VIEW", "Help", "-", "مشاهده راهنمای ورود از صفحه Login")}>راهنما</button>
          </p>
        </div>
      </div>
    </div>
  );
}
