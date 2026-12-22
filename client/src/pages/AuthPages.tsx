import { useState, type FormEvent } from "react";
import { PageWrap } from "../components/Layout";
import { Alert, Button, Card, Field, Input } from "../components/ui";
import { api, errorText } from "../lib/api";
import { useApp } from "../store";

function CenterCard({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <PageWrap narrow>
      <Card className="p-6 md:p-9 max-w-md mx-auto">
        <h1 className="text-2xl md:text-3xl font-black text-navy-900 text-center">{title}</h1>
        <p className="mt-2 text-sm text-slate-600 text-center leading-relaxed">{sub}</p>
        <div className="mt-7">{children}</div>
      </Card>
    </PageWrap>
  );
}

export function LoginPage() {
  const { t, navigate, setUser, locale } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const { user } = await api.login({ email, password });
      setUser(user);
      if (user.locale === "ar" || user.locale === "en") {
        // keep current UI locale; server preference is informational
        void locale;
      }
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(errorText(t, err));
    } finally { setBusy(false); }
  }

  return (
    <CenterCard title={t.auth.loginT} sub={t.auth.loginSub}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label={t.auth.email}><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" dir="ltr" /></Field>
        <Field label={t.auth.password}><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" /></Field>
        <div className="text-end"><button type="button" className="text-sm font-bold text-soft-600 hover:underline cursor-pointer" onClick={() => navigate("/forgot-password")}>{t.auth.forgot}</button></div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{t.auth.loginBtn}</Button>
        <p className="text-center text-sm text-slate-600">
          {t.auth.noAccount}{" "}
          <button type="button" className="font-extrabold text-navy-800 hover:underline cursor-pointer" onClick={() => navigate("/register")}>{t.nav.register}</button>
        </p>
      </form>
    </CenterCard>
  );
}

export function RegisterPage() {
  const { t, navigate, setUser, locale } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError(t.auth.mismatch); return; }
    setBusy(true); setError("");
    try {
      const { user } = await api.register({ email, password, displayName: name, locale });
      setUser(user);
      navigate("/dashboard");
    } catch (err) {
      setError(errorText(t, err));
    } finally { setBusy(false); }
  }

  return (
    <CenterCard title={t.auth.registerT} sub={t.auth.registerSub}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label={t.auth.name}><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t.auth.email}><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" dir="ltr" /></Field>
        <Field label={t.auth.password} hint={t.auth.passwordHint}><Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" /></Field>
        <Field label={t.auth.passwordConfirm}><Input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} dir="ltr" /></Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>{t.auth.registerBtn}</Button>
        <p className="text-center text-sm text-slate-600">
          {t.auth.hasAccount}{" "}
          <button type="button" className="font-extrabold text-navy-800 hover:underline cursor-pointer" onClick={() => navigate("/login")}>{t.nav.login}</button>
        </p>
      </form>
    </CenterCard>
  );
}

export function ForgotPage() {
  const { t, navigate } = useApp();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await api.forgot(email);
      setSent(true);
    } catch (err) {
      setError(errorText(t, err));
    } finally { setBusy(false); }
  }

  return (
    <CenterCard title={t.auth.forgotT} sub={t.auth.forgotSub}>
      {sent ? (
        <div className="space-y-4">
          <Alert tone="green">{t.auth.forgotSent}</Alert>
          <Button className="w-full" onClick={() => navigate("/login")}>{t.auth.loginBtn}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label={t.auth.email}><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" /></Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{t.auth.forgotBtn}</Button>
        </form>
      )}
    </CenterCard>
  );
}

export function ResetPage() {
  const { t, navigate } = useApp();
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { setError(t.auth.mismatch); return; }
    setBusy(true); setError("");
    try {
      await api.reset(token, password);
      setDone(true);
    } catch (err) {
      setError(errorText(t, err));
    } finally { setBusy(false); }
  }

  return (
    <CenterCard title={t.auth.resetT} sub={t.auth.resetSub}>
      {done ? (
        <div className="space-y-4">
          <Alert tone="green">{t.auth.resetDone}</Alert>
          <Button className="w-full" onClick={() => navigate("/login")}>{t.auth.backLogin}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label={t.auth.password}><Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" /></Field>
          <Field label={t.auth.passwordConfirm}><Input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} dir="ltr" /></Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{t.auth.resetBtn}</Button>
        </form>
      )}
    </CenterCard>
  );
}
