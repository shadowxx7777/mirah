import { Download, KeyRound, Trash2, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PageWrap } from "../components/Layout";
import { Alert, Button, Card, Field, Input } from "../components/ui";
import { api, errorText } from "../lib/api";
import { useApp } from "../store";

export function SettingsPage() {
  const { t, user, setUser, locale, setLocale, navigate } = useApp();
  const [name, setName] = useState(user?.displayName ?? "");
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
      const { user: u } = await api.updateProfile({ displayName: name, locale });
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
        <h2 className="font-extrabold text-navy-900 flex items-center gap-2"><UserRound size={19} className="text-soft-600" />{t.settingsPage.profileT}</h2>
        <form onSubmit={saveProfile} className="mt-4 space-y-4">
          {profileSaved && <Alert tone="green">{t.settingsPage.saved}</Alert>}
          <Field label={t.settingsPage.name}><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label={t.settingsPage.locale}>
            <div className="flex gap-2">
              <Button type="button" variant={locale === "ar" ? "primary" : "soft"} onClick={() => setLocale("ar")}>العربية</Button>
              <Button type="button" variant={locale === "en" ? "primary" : "soft"} onClick={() => setLocale("en")}>English</Button>
            </div>
          </Field>
          <p className="text-sm font-bold text-slate-500" dir="ltr">{user?.email}</p>
          <Button type="submit">{t.common.save}</Button>
        </form>
      </Card>

      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-navy-900 flex items-center gap-2"><KeyRound size={19} className="text-soft-600" />{t.settingsPage.passwordT}</h2>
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
