import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { dicts, type Dict, type Locale } from "./i18n/dict";
import { api, type SafeUser } from "./lib/api";

export type ThemeMode = "light" | "dark";

interface AppState {
  user: SafeUser | null;
  ready: boolean;
  locale: Locale;
  t: Dict;
  setLocale: (l: Locale) => void;
  theme: ThemeMode;
  setTheme: (th: ThemeMode) => void;
  toggleTheme: () => void;
  setUser: (u: SafeUser | null) => void;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  route: string;
  navigate: (path: string) => void;
}

function initialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("mirah:theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* ignore */ }
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp outside provider");
  return ctx;
}

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem("mirah:locale");
    if (saved === "ar" || saved === "en") return saved;
  } catch { /* ignore */ }
  return "ar";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [ready, setReady] = useState(false);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);
  const [route, setRoute] = useState(() => window.location.pathname);

  const navigate = useCallback((path: string) => {
    const [pathname, hash] = path.split("#");
    const targetPath = pathname || window.location.pathname;
    if (targetPath !== window.location.pathname || hash) {
      window.history.pushState({}, "", path);
    }
    setRoute(targetPath);
    if (hash) {
      setTimeout(() => {
        document.querySelector(`#${hash}`)?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      window.scrollTo({ top: 0 });
    }
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem("mirah:locale", l); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    document.title = locale === "ar" ? "MIRAH — اكتشف الصورة التي لا تراها" : "MIRAH — See yourself through other eyes";
  }, [locale]);

  const setTheme = useCallback((th: ThemeMode) => {
    setThemeState(th);
    try { localStorage.setItem("mirah:theme", th); } catch { /* ignore */ }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      try { localStorage.setItem("mirah:theme", next); } catch { /* ignore */ }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const refreshMe = useCallback(async () => {
    try {
      const { user: u } = await api.me();
      setUser(u);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void refreshMe(); }, [refreshMe]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* ignore */ }
    setUser(null);
    navigate("/");
  }, [navigate]);

  return (
    <Ctx.Provider value={{ user, ready, locale, t: dicts[locale], setLocale, theme, setTheme, toggleTheme, setUser, logout, refreshMe, route, navigate }}>
      {children}
    </Ctx.Provider>
  );
}
