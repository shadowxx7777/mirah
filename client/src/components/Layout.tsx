import { Globe, Instagram, LayoutDashboard, LifeBuoy, LogOut, Menu, Moon, Settings, ShieldCheck, Sun, Wallet, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useApp } from "../store";
import { Logo } from "./ui";

export function Header() {
  const { t, user, locale, setLocale, navigate, logout, route, theme, toggleTheme } = useApp();
  const [open, setOpen] = useState(false);
  const go = (p: string) => { setOpen(false); navigate(p); };

  const linkCls = (active: boolean) =>
    `px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${active ? "bg-white/15 text-white" : "text-soft-200 hover:text-white hover:bg-white/10"}`;

  return (
    <header className="sticky top-0 z-40 bg-navy-900/95 backdrop-blur border-b border-white/10">
      <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
        <button onClick={() => go("/")} className="cursor-pointer" aria-label="MIRAH">
          <Logo />
        </button>

        <nav className="hidden md:flex items-center gap-1">
          <button className={linkCls(route === "/")} onClick={() => go("/")}>{t.nav.home}</button>
          {!user && <>
            <button className={linkCls(false)} onClick={() => go("/#how")}>{t.nav.how}</button>
            <button className={linkCls(false)} onClick={() => go("/#plans")}>{t.nav.plans}</button>
          </>}
          <button className={linkCls(route.startsWith("/help"))} onClick={() => go("/help")}><span className="inline-flex items-center gap-1.5"><LifeBuoy size={16} />{t.nav.help}</span></button>
          {user && <>
            <button className={linkCls(route.startsWith("/dashboard"))} onClick={() => go("/dashboard")}><span className="inline-flex items-center gap-1.5"><LayoutDashboard size={16} />{t.nav.dashboard}</span></button>
            <button className={linkCls(route.startsWith("/billing"))} onClick={() => go("/billing")}><span className="inline-flex items-center gap-1.5"><Wallet size={16} />{t.nav.billing}</span></button>
            <button className={linkCls(route.startsWith("/settings"))} onClick={() => go("/settings")}><span className="inline-flex items-center gap-1.5"><Settings size={16} />{t.nav.settings}</span></button>
            {user.role === "admin" && (
              <button className={linkCls(route.startsWith("/admin"))} onClick={() => go("/admin")}><span className="inline-flex items-center gap-1.5"><ShieldCheck size={16} />{t.nav.admin}</span></button>
            )}
          </>}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label={theme === "dark" ? t.settingsPage.themeLight : t.settingsPage.themeDark}
            title={theme === "dark" ? t.settingsPage.themeLight : t.settingsPage.themeDark}
            className="inline-flex items-center rounded-xl border border-white/25 text-soft-300 p-2.5 hover:bg-white/10 cursor-pointer transition"
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 text-white text-sm font-bold px-3 py-2 hover:bg-white/10 cursor-pointer transition"
          >
            <Globe size={16} /> {t.nav.language}
          </button>
          {!user ? (
            <>
              <button onClick={() => go("/login")} className="hidden sm:inline-flex rounded-xl px-3 py-2 text-sm font-bold text-soft-200 hover:text-white cursor-pointer">{t.nav.login}</button>
              <button onClick={() => go("/register")} className="rounded-xl bg-white text-navy-900 px-4 py-2 text-sm font-extrabold hover:bg-soft-100 cursor-pointer transition">{t.nav.register}</button>
            </>
          ) : (
            <button onClick={() => void logout()} className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/25 text-white px-3 py-2 text-sm font-bold hover:bg-white/10 cursor-pointer">
              <LogOut size={15} /> {t.nav.logout}
            </button>
          )}
          <button className="md:hidden text-white p-1.5 cursor-pointer" onClick={() => setOpen(!open)} aria-label="menu">
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="md:hidden border-t border-white/10 px-4 pb-4 pt-2 flex flex-col gap-1">
          <button className={linkCls(route === "/")} onClick={() => go("/")}>{t.nav.home}</button>
          <button className={linkCls(false)} onClick={() => go("/help")}>{t.nav.help}</button>
          {user ? <>
            <button className={linkCls(false)} onClick={() => go("/dashboard")}>{t.nav.dashboard}</button>
            <button className={linkCls(false)} onClick={() => go("/billing")}>{t.nav.billing}</button>
            <button className={linkCls(false)} onClick={() => go("/settings")}>{t.nav.settings}</button>
            {user.role === "admin" && <button className={linkCls(false)} onClick={() => go("/admin")}>{t.nav.admin}</button>}
            <button className={linkCls(false)} onClick={() => { setOpen(false); void logout(); }}>{t.nav.logout}</button>
          </> : <>
            <button className={linkCls(false)} onClick={() => go("/login")}>{t.nav.login}</button>
            <button className={linkCls(false)} onClick={() => go("/register")}>{t.nav.register}</button>
          </>}
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  const { t, navigate } = useApp();
  return (
    <footer className="bg-navy-950 text-soft-200 mt-16">
      <div className="mx-auto max-w-6xl px-4 py-10 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex flex-col items-center md:items-start gap-2">
          <Logo />
          <p className="text-sm text-soft-300">{t.brand.tagline} · See Yourself Through Other Eyes</p>
        </div>
        <div className="flex items-center gap-5 text-sm font-bold">
          <button className="hover:text-white cursor-pointer" onClick={() => navigate("/help")}>{t.nav.help}</button>
          <button className="hover:text-white cursor-pointer" onClick={() => navigate("/privacy")}>{t.footer.privacy}</button>
          <button className="hover:text-white cursor-pointer" onClick={() => navigate("/terms")}>{t.footer.terms}</button>
          <a
            href="https://www.instagram.com/shadow.____.7"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-soft-300 hover:text-white transition"
            aria-label="Instagram"
          >
            <Instagram size={17} />
            <span dir="ltr">@shadow.____.7</span>
          </a>
        </div>
        <p className="text-xs text-soft-400">{t.footer.rights}</p>
      </div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 w-full">{children}</main>
      <Footer />
    </div>
  );
}

export function PageWrap({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto px-4 py-8 md:py-12 w-full ${narrow ? "max-w-2xl" : "max-w-6xl"}`}>{children}</div>;
}
