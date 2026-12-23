import { Download, Instagram, KeyRound, Moon, Sun, Trash2, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, Field, Input } from "../components/ui";
import { api, errorText } from "../lib/api";
import { useApp } from "../store";

export function SettingsPage() {
  const { t, user, setUser, locale, setLocale, navigate, theme, setTheme } = useApp();
  const [name, setName] = useState(user?.displayName ?? "");
  const [insta, setInsta] = useState(user?.instagram ?? "");
  const [profileSaved, setProfileSaved] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwError, setPwError] = useState("");
  const [deletePw, setDeletePw] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    try {
      const { user: u } = await api.updateProfile({ displayName: name, locale, instagram: insta.trim().replace(/^@/, "") });
      setUser(u);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    } catch { /* ignore */ }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg(""); setPwError("");
    try {
      await api.changePassword(currentPw, newPw);
      setPwMsg(t.settingsPage.pwDone);
      setCurrentPw(""); setNewPw("");
    } catch (err) {
      setPwError(errorText(t, err));
    }
  }

  async function exportData() {
    try {
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mirah-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* ignore */ }
  }

  async function deleteAccount() {
    setBusy(true); setDeleteError("");
    try {
      await api.deleteAccount(deletePw);
      setUser(null);
      navigate("/");
    } catch (err) {
      setDeleteError(errorText(t, err));
    } finally { setBusy(false); }
  }

  return (
    <PageWrap narrow>
      <h1 className="text-3xl font-black text-navy-900">{t.settingsPage.title}</h1>
      <p className="mt-1 text-slate-600">{t.settingsPage.sub}</p>

      <Card className="mt-7 p-6">
        <div className="flex items-center gap-4">
          <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-700 via-navy-800 to-navy-950 text-soft-300 text-2xl font-black ring-2 ring-soft-500/60 shadow-card">
            {(user?.displayName ?? "?").trim().charAt(0) || "?"}
          </span>
          <div className="min-w-0">
            <h2 className="font-extrabold text-navy-900 flex items-center gap-2 flex-wrap">
              <UserRound size={19} className="text-soft-600" />{t.settingsPage.profileT}
              <Badge tone={user?.role === "admin" ? "navy" : "soft"}>{user?.role === "admin" ? t.settingsPage.roleAdmin : t.settingsPage.roleUser}</Badge>
            </h2>
            <p className="text-sm font-bold text-slate-500 truncate" dir="ltr">{user?.email}</p>
            <p className="text-xs font-bold text-slate-400 mt-0.5">
              {t.settingsPage.memberSince}: {user ? new Date(user.createdAt).toLocaleDateString(locale === "ar" ? "ar" : "en-US") : "—"}
            </p>
            {user?.instagram && (
              <a href={`https://www.instagram.com/${user.instagram}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 mt-1.5 text-sm font-extrabold text-soft-600 hover:underline" dir="ltr">
                <Instagram size={15} /> @{user.instagram}
              </a>
            )}
          </div>
        </div>
        <form onSubmit={saveProfile} className="mt-5 space-y-4">
          {profileSaved && <Alert tone="green">{t.settingsPage.saved}</Alert>}
          <Field label={t.settingsPage.name}><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label={t.settingsPage.instagram} hint={t.settingsPage.instagramHint}>
            <div className="relative">
              <Instagram size={17} className="absolute top-1/2 -translate-y-1/2 start-3.5 text-slate-400 pointer-events-none" />
              <Input value={insta} onChange={(e) => setInsta(e.target.value)} dir="ltr" placeholder="shadow.____.7" className="!ps-10" maxLength={31} />
            </div>
          </Field>
          <Field label={t.settingsPage.emailReadonly}>
            <Input value={user?.email ?? ""} readOnly dir="ltr" className="opacity-70" />
          </Field>
          <Field label={t.settingsPage.locale}>
            <div className="flex gap-2">
              <Button type="button" variant={locale === "ar" ? "primary" : "soft"} onClick={() => setLocale("ar")}>العربية</Button>
              <Button type="button" variant={locale === "en" ? "primary" : "soft"} onClick={() => setLocale("en")}>English</Button>
            </div>
          </Field>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Card>

      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-navy-900">{t.settingsPage.appearanceT}</h2>
        <div className="mt-4 flex gap-2">
          <Button type="button" variant={theme === "light" ? "primary" : "soft"} onClick={() => setTheme("light")}><Sun size={17} />{t.settingsPage.themeLight}</Button>
          <Button type="button" variant={theme === "dark" ? "primary" : "soft"} onClick={() => setTheme("dark")}><Moon size={17} />{t.settingsPage.themeDark}</Button>
        </div>
      </Card>

      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-navy-900 flex items-center gap-2"><KeyRound size={19} className="text-soft-600" />{t.settingsPage.accountT} — {t.settingsPage.passwordT}</h2>
        <form onSubmit={changePassword} className="mt-4 space-y-4">
          {pwMsg && <Alert tone="green">{pwMsg}</Alert>}
          {pwError && <Alert>{pwError}</Alert>}
          <Field label={t.settingsPage.currentPw}><Input type="password" required value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} dir="ltr" /></Field>
          <Field label={t.settingsPage.newPw}><Input type="password" required minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} dir="ltr" /></Field>
          <Button type="submit">{t.settingsPage.changePw}</Button>
        </form>
      </Card>

      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-navy-900 flex items-center gap-2"><Download size={19} className="text-soft-600" />{t.settingsPage.exportT}</h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.settingsPage.exportD}</p>
        <Button variant="soft" className="mt-4" onClick={() => void exportData()}>{t.settingsPage.exportBtn}</Button>
      </Card>

      <Card className="mt-5 p-6 !border-red-200">
        <h2 className="font-extrabold text-red-700 flex items-center gap-2"><Trash2 size={19} />{t.settingsPage.deleteT}</h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.settingsPage.deleteD}</p>
        {deleteError && <div className="mt-3"><Alert>{deleteError}</Alert></div>}
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <Input type="password" value={deletePw} onChange={(e) => setDeletePw(e.target.value)} placeholder={t.settingsPage.deletePwPh} dir="ltr" className="sm:flex-1" />
          <Button variant="danger" disabled={busy || !deletePw} onClick={() => void deleteAccount()}>{t.settingsPage.deleteBtn}</Button>
        </div>
      </Card>
    </PageWrap>
  );
}
