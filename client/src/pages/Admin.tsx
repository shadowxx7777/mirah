import { Check, FolderOpen, Flag, ScrollText, Search, Settings2, ShieldCheck, Users, Wallet, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, Field, Input, Spinner, Textarea } from "../components/ui";
import { api, errorText, type AppSettings, type PaymentRow } from "../lib/api";
import { useApp } from "../store";

type Tab = "overview" | "payments" | "users" | "settings" | "moderation" | "audit";

export function AdminPage() {
  const { t } = useApp();
  const [tab, setTab] = useState<Tab>("overview");

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: "overview", label: t.admin.tabs.overview, icon: FolderOpen },
    { key: "payments", label: t.admin.tabs.payments, icon: Wallet },
    { key: "users", label: t.admin.tabs.users, icon: Users },
    { key: "settings", label: t.admin.tabs.settings, icon: Settings2 },
    { key: "moderation", label: t.admin.tabs.moderation, icon: Flag },
    { key: "audit", label: t.admin.tabs.audit, icon: ScrollText },
  ];

  return (
    <PageWrap>
      <h1 className="text-3xl font-black text-navy-900 flex items-center gap-2"><ShieldCheck className="text-soft-600" />{t.admin.title}</h1>
      <p className="mt-1 text-slate-600">{t.admin.sub}</p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-extrabold cursor-pointer transition ${tab === tb.key ? "bg-navy-800 text-white shadow-card" : "bg-white border border-line text-navy-800 hover:bg-soft-100"}`}
          >
            <tb.icon size={16} />{tb.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "overview" && <Overview />}
        {tab === "payments" && <PaymentsTab />}
        {tab === "users" && <UsersTab />}
        {tab === "settings" && <SettingsTab />}
        {tab === "moderation" && <ModerationTab />}
        {tab === "audit" && <AuditTab />}
      </div>
    </PageWrap>
  );
}

function Overview() {
  const { t } = useApp();
  const [stats, setStats] = useState<any>(null);
  useEffect(() => { api.adminStats().then(setStats).catch(() => {}); }, []);
  if (!stats) return <Spinner label={t.common.loading} />;
  const cards = [
    { label: t.admin.totalUsers, value: stats.users },
    { label: t.admin.totalSurveys, value: stats.surveys },
    { label: t.admin.totalResponses, value: stats.responses },
    { label: `${t.admin.paymentsTotal} (${t.admin.pending})`, value: stats.payments.pending },
    { label: t.admin.approved, value: stats.payments.approved },
    { label: t.admin.openFlags, value: stats.openFlags },
  ];
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {cards.map((c) => (
        <Card key={c.label} className="p-6 text-center">
          <p className="text-sm font-bold text-slate-500">{c.label}</p>
          <p className="mt-1 text-4xl font-black text-navy-900" dir="ltr">{c.value}</p>
        </Card>
      ))}
      <Card className="p-6 sm:col-span-2 lg:col-span-3">
        <p className="text-sm font-bold text-slate-500">{t.admin.settingsT}</p>
        <p className="mt-2 text-sm font-semibold text-navy-800 leading-relaxed" dir="ltr">
          free={stats.settings.freeSurveyLimit} · minRespondents={stats.settings.minRespondents} · price={stats.settings.premiumPriceSyp} SYP · grant={stats.settings.premiumGrantSurveys}
        </p>
      </Card>
    </div>
  );
}

function PaymentsTab() {
  const { t } = useApp();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [filter, setFilter] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(() => {
    api.adminPayments(filter).then((r) => setRows(r.payments)).catch((e) => setError(errorText(t, e)));
  }, [filter, t]);

  useEffect(() => { load(); }, [load]);

  async function act(id: string, fn: () => Promise<unknown>) {
    setBusy(id); setError("");
    try { await fn(); load(); }
    catch (e) { setError(errorText(t, e)); }
    finally { setBusy(""); }
  }

  const tone = (s: string): "amber" | "green" | "red" => (s === "approved" ? "green" : s === "rejected" ? "red" : "amber");
  const label = (s: string) => (s === "approved" ? t.billing.approved : s === "rejected" ? t.billing.rejected : t.billing.pending);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <h2 className="font-extrabold text-navy-900">{t.admin.tabs.payments}</h2>
        <div className="flex gap-1.5">
          {["", "pending", "approved", "rejected"].map((f) => (
            <button key={f || "all"} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${filter === f ? "bg-navy-800 text-white" : "bg-soft-100 text-navy-800"}`}>
              {f === "" ? t.common.all : label(f)}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
      {rows.length === 0 ? <p className="mt-4 text-slate-500 font-semibold">—</p> : (
        <div className="mt-4 space-y-3">
          {rows.map((p) => (
            <div key={p.id} className="rounded-2xl border border-line bg-mist p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-navy-900" dir="ltr">{p.amount.toLocaleString("en-US")} SYP</span>
                  <Badge tone={tone(p.status)}>{label(p.status)}</Badge>
                  <Badge tone="soft">{t.admin.grant}: +{p.grantSnapshot}</Badge>
                </div>
                <span className="text-xs font-bold text-slate-500">{new Date(p.createdAt).toLocaleString()}</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-700">
                {t.admin.buyer}: <span dir="ltr">{p.buyerEmail ?? "—"}</span>
              </p>
              <p className="text-sm font-mono font-bold text-navy-800" dir="ltr">{p.reference}</p>
              {p.adminNote && <p className="mt-1 text-sm text-red-700 font-semibold">{p.adminNote}</p>}
              {p.status === "pending" && (
                <div className="mt-3 flex flex-col sm:flex-row gap-2">
                  <Input value={notes[p.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))} placeholder={t.admin.rejectNotePh} className="sm:flex-1" />
                  <Button size="sm" disabled={busy === p.id} onClick={() => void act(p.id, () => api.adminApprovePayment(p.id))}><Check size={15} />{t.common.approve}</Button>
                  <Button variant="danger" size="sm" disabled={busy === p.id} onClick={() => void act(p.id, () => api.adminRejectPayment(p.id, notes[p.id] ?? ""))}><X size={15} />{t.common.reject}</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function UsersTab() {
  const { t, user: me } = useApp();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [grants, setGrants] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState("");

  const load = useCallback(() => {
    api.adminUsers(q).then((r) => setRows(r.users)).catch((e) => setError(errorText(t, e)));
  }, [q, t]);

  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<unknown>) {
    setError("");
    try { await fn(); load(); } catch (e) { setError(errorText(t, e)); }
  }

  return (
    <Card className="p-6">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <h2 className="font-extrabold text-navy-900">{t.admin.tabs.users}</h2>
        <div className="relative sm:w-72">
          <Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.common.search} className="!ps-9" />
        </div>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
      <div className="mt-4 space-y-3">
        {rows.map((u) => (
          <div key={u.id} className="rounded-2xl border border-line bg-mist p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-extrabold text-navy-900">{u.displayName} {u.role === "admin" && <Badge tone="navy">admin</Badge>}</p>
                <p className="text-xs font-bold text-slate-500" dir="ltr">{u.email} · {u.status}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="soft" size="sm" onClick={() => void act(() => api.adminUpdateUser(u.id, { status: u.status === "active" ? "disabled" : "active" }))}>
                  {u.status === "active" ? t.admin.disable : t.admin.enable}
                </Button>
                <Button variant="soft" size="sm" onClick={() => void act(() => api.adminUpdateUser(u.id, { role: u.role === "admin" ? "user" : "admin" }))}>
                  {u.role === "admin" ? t.admin.makeUser : t.admin.makeAdmin}
                </Button>
                {u.id !== me?.id && (confirmDeleteId === u.id ? (
                  <>
                    <Button variant="danger" size="sm" onClick={() => void act(() => api.adminDeleteUser(u.id))}>{t.common.delete}</Button>
                    <Button variant="soft" size="sm" onClick={() => setConfirmDeleteId("")}>{t.common.cancel}</Button>
                  </>
                ) : (
                  <Button variant="danger" size="sm" onClick={() => setConfirmDeleteId(u.id)}>{t.common.delete}</Button>
                ))}
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <Input type="number" min={1} value={grants[u.id] ?? ""} onChange={(e) => setGrants((g) => ({ ...g, [u.id]: e.target.value }))} placeholder={t.admin.grantN} className="sm:max-w-40" dir="ltr" />
              <Button size="sm" onClick={() => { const n = Number(grants[u.id]); if (n > 0) void act(() => api.adminGrant(u.id, n)); }}>{t.admin.grantCredits}</Button>
            </div>
          </div>
        ))}
        {rows.length === 0 && <p className="text-slate-500 font-semibold">—</p>}
      </div>
    </Card>
  );
}

function SettingsTab() {
  const { t } = useApp();
  const [form, setForm] = useState<AppSettings | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { api.adminSettings().then(setForm).catch(() => {}); }, []);

  if (!form) return <Spinner label={t.common.loading} />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(""); setSaved(false);
    try {
      const updated = await api.adminUpdateSettings(form);
      setForm(updated);
      setSaved(true);
    } catch (err) { setError(errorText(t, err)); }
  }

  const num = (key: "freeSurveyLimit" | "freeWindowDays" | "minRespondents" | "premiumPriceSyp" | "premiumGrantSurveys") => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: Number(e.target.value) }),
  });

  return (
    <Card className="p-6 max-w-2xl">
      <h2 className="font-extrabold text-navy-900">{t.admin.settingsT}</h2>
      <form onSubmit={submit} className="mt-5 space-y-4">
        {error && <Alert>{error}</Alert>}
        {saved && <Alert tone="green">{t.settingsPage.saved}</Alert>}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t.admin.freeLimit}><Input type="number" min={0} {...num("freeSurveyLimit")} dir="ltr" /></Field>
          <Field label={t.admin.freeWindowDays}><Input type="number" min={1} {...num("freeWindowDays")} dir="ltr" /></Field>
          <Field label={t.admin.minResp}><Input type="number" min={1} {...num("minRespondents")} dir="ltr" /></Field>
          <Field label={t.admin.price}><Input type="number" min={0} {...num("premiumPriceSyp")} dir="ltr" /></Field>
          <Field label={t.admin.grantPerPay}><Input type="number" min={0} {...num("premiumGrantSurveys")} dir="ltr" /></Field>
        </div>
        <Field label={t.admin.shamCode}><Input value={form.shamcashAccountCode} onChange={(e) => setForm({ ...form, shamcashAccountCode: e.target.value })} dir="ltr" /></Field>
        <Field label={t.admin.supportEmail}><Input type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} dir="ltr" /></Field>
        <Field label={t.admin.instructions}><Textarea rows={5} value={form.shamcashInstructions} onChange={(e) => setForm({ ...form, shamcashInstructions: e.target.value })} /></Field>
        <Button type="submit" size="lg">{t.common.save}</Button>
      </form>
    </Card>
  );
}

function ModerationTab() {
  const { t } = useApp();
  const [data, setData] = useState<{ heldComments: any[]; openFlags: any[] } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.adminModeration().then(setData).catch((e) => setError(errorText(t, e)));
  }, [t]);

  useEffect(() => { load(); }, [load]);

  async function act(responseId: string, action: "approve" | "remove") {
    setError("");
    try { await api.adminCommentAction(responseId, action); load(); }
    catch (e) { setError(errorText(t, e)); }
  }

  if (!data) return <Spinner label={t.common.loading} />;

  return (
    <div className="space-y-5">
      {error && <Alert>{error}</Alert>}
      <Card className="p-6">
        <h2 className="font-extrabold text-navy-900">{t.admin.moderationHeld}</h2>
        {data.heldComments.length === 0 ? <p className="mt-3 text-slate-500 font-semibold">—</p> : (
          <div className="mt-4 space-y-3">
            {data.heldComments.map((h: any) => (
              <div key={h.responseId} className="rounded-2xl border border-line bg-mist p-4">
                <p className="font-semibold text-navy-900 leading-relaxed">«{h.comment}»</p>
                <p className="text-xs font-bold text-slate-400 mt-1">{h.surveyTitle}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => void act(h.responseId, "approve")}><Check size={15} />{t.admin.approveComment}</Button>
                  <Button variant="danger" size="sm" onClick={() => void act(h.responseId, "remove")}><X size={15} />{t.admin.removeComment}</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card className="p-6">
        <h2 className="font-extrabold text-navy-900">{t.admin.moderationFlags}</h2>
        {data.openFlags.length === 0 ? <p className="mt-3 text-slate-500 font-semibold">—</p> : (
          <div className="mt-4 space-y-3">
            {data.openFlags.map((f: any) => (
              <div key={f.id} className="rounded-2xl border border-line bg-mist p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-navy-900">{f.reason || "—"}</p>
                  <p className="text-xs text-slate-400 font-semibold">{new Date(f.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void act(f.responseId, "approve")}><Check size={15} />{t.admin.approveComment}</Button>
                  <Button variant="danger" size="sm" onClick={() => void act(f.responseId, "remove")}><X size={15} />{t.admin.removeComment}</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function AuditTab() {
  const { t } = useApp();
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { api.adminAudit().then((r) => setRows(r.entries)).catch(() => setRows([])); }, []);
  if (rows === null) return <Spinner label={t.common.loading} />;
  return (
    <Card className="p-6 overflow-x-auto">
      <h2 className="font-extrabold text-navy-900">{t.admin.tabs.audit}</h2>
      {rows.length === 0 ? <p className="mt-3 text-slate-500 font-semibold">{t.admin.noAudit}</p> : (
        <table className="mt-4 w-full text-sm min-w-[640px]">
          <thead>
            <tr className="text-slate-500 border-b border-line">
              <th className="py-2 text-start font-extrabold">{t.admin.auditAction}</th>
              <th className="py-2 text-start font-extrabold">{t.admin.auditTarget}</th>
              <th className="py-2 text-start font-extrabold">{t.common.date}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-b border-line/70 last:border-0">
                <td className="py-2 font-mono font-bold text-navy-900" dir="ltr">{r.action}</td>
                <td className="py-2 text-slate-600" dir="ltr">{r.targetType} {r.targetId?.slice(0, 8)}</td>
                <td className="py-2 text-slate-500">{new Date(r.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
