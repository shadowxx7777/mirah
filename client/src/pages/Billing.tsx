import { Check, Copy, Landmark, ShieldAlert } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, Field, Input, Spinner } from "../components/ui";
import { api, errorText, type PaymentRow, type PublicSettings, type Quota } from "../lib/api";
import { useApp } from "../store";

const STATUS_TONE: Record<string, "amber" | "green" | "red"> = { pending: "amber", approved: "green", rejected: "red" };

export function BillingPage() {
  const { t, locale } = useApp();
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [orders, setOrders] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [reference, setReference] = useState("");
  const [qrSrc, setQrSrc] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [s, q, o] = await Promise.all([api.publicSettings(), api.quota(), api.myPayments()]);
      setSettings(s); setQuota(q); setOrders(o.payments);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const code = settings?.shamcashAccountCode;
    if (!code) { setQrSrc(""); return; }
    QRCode.toDataURL(code, { width: 440, margin: 2, color: { dark: "#0A2450", light: "#ffffff" } })
      .then(setQrSrc)
      .catch(() => setQrSrc(""));
  }, [settings?.shamcashAccountCode]);

  async function copyCode() {
    const code = settings?.shamcashAccountCode ?? "";
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setSent(false);
    try {
      await api.createPayment(reference);
      setReference("");
      setSent(true);
      await load();
    } catch (err) {
      setError(errorText(t, err));
    } finally { setBusy(false); }
  }

  const statusLabel = (s: string) =>
    s === "approved" ? t.billing.approved : s === "rejected" ? t.billing.rejected : t.billing.pending;

  if (loading) return <PageWrap><Spinner label={t.common.loading} /></PageWrap>;

  return (
    <PageWrap>
      <h1 className="text-3xl font-black text-navy-900">{t.billing.title}</h1>
      <p className="mt-2 text-slate-600 max-w-2xl leading-relaxed">{t.billing.sub}</p>

      <div className="mt-7 grid lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-5">
          <Card className="p-6">
            <h2 className="font-extrabold text-navy-900 flex items-center gap-2"><Landmark size={20} className="text-soft-600" />{t.billing.instructionsT}</h2>
            {settings?.shamcashInstructions ? (
              <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-mist border border-line p-4 text-[15px] leading-relaxed font-semibold text-navy-900 font-sans">{settings.shamcashInstructions}</pre>
            ) : (
              <p className="mt-3 text-slate-600 font-semibold">{t.billing.instructionsEmpty}</p>
            )}
            {settings?.shamcashAccountCode && (
              <div className="mt-5 rounded-2xl border-2 border-dashed border-soft-300 bg-soft-100/60 p-5 text-center">
                <p className="font-extrabold text-navy-900">{t.billing.shamCode}</p>
                {qrSrc && <img src={qrSrc} alt="Sham Cash QR" className="mx-auto mt-3 w-52 h-52 rounded-2xl bg-white p-1.5 shadow-card" />}
                <code className="mt-3 block break-all font-mono text-sm font-bold text-navy-900" dir="ltr">{settings.shamcashAccountCode}</code>
                <Button variant="soft" size="sm" className="mt-3" onClick={() => void copyCode()}>
                  {copiedCode ? <Check size={15} /> : <Copy size={15} />}{copiedCode ? t.common.copied : t.common.copy}
                </Button>
                <p className="mt-2 text-xs font-semibold text-slate-500">{t.billing.shamCodeHint}</p>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-sm font-bold text-navy-800">
              <span>{t.billing.price}: <b dir="ltr">{settings?.premiumPriceSyp?.toLocaleString("en-US") ?? "100"}</b> {locale === "ar" ? "ليرة سورية جديدة" : "SYP"}</span>
              <span>+ <b dir="ltr">{settings?.premiumGrantSurveys ?? 10}</b> {t.billing.grants}</span>
            </div>
          </Card>

          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              {error && <Alert>{error}</Alert>}
              {sent && <Alert tone="green">{t.billing.sent}</Alert>}
              <Field label={t.billing.refT} hint={t.billing.refHelp}>
                <Input required value={reference} onChange={(e) => setReference(e.target.value)} placeholder={t.billing.refPh} dir="ltr" minLength={6} maxLength={64} />
              </Field>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex gap-2 text-sm font-semibold text-amber-900 leading-relaxed">
                <ShieldAlert size={18} className="shrink-0 mt-0.5" />
                <span>{locale === "ar" ? "تنبيه أمان: لا تشارك كلمة مرور شام كاش أو رمز التحقق OTP مع أي شخص — MIRAH لا يطلبهما أبداً." : "Security notice: never share your Sham Cash password or OTP code with anyone — MIRAH never asks for them."}</span>
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={busy}>{t.billing.submit}</Button>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-2 space-y-5">
          {quota && (
            <Card className="p-6 !bg-navy-900 !border-navy-900 text-white">
              <h2 className="font-extrabold">{t.billing.quotaNow}</h2>
              <p className="mt-3 text-4xl font-black" dir="ltr">{quota.remaining} <span className="text-base font-bold text-soft-300">{t.billing.remaining}</span></p>
              <p className="mt-1 text-sm text-soft-300 font-semibold">
                {t.dashboard.windowFree}: <span dir="ltr">{quota.freeUsedInWindow}/{quota.freeLimit}</span> · {t.dashboard.paidBalanceTxt}: <span dir="ltr">{quota.paidBalance}</span>
              </p>
              <p className="text-xs text-soft-400 font-semibold">{t.dashboard.windowReset}: {new Date(quota.windowEnd).toLocaleDateString(locale === "ar" ? "ar" : "en-US")}</p>
            </Card>
          )}

          <Card className="p-6">
            <h2 className="font-extrabold text-navy-900">{t.billing.myOrders}</h2>
            {orders.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 font-semibold">{t.billing.noOrders}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {orders.map((o) => (
                  <div key={o.id} className="rounded-2xl border border-line bg-mist p-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-black text-navy-900" dir="ltr">{o.amount.toLocaleString("en-US")} SYP</span>
                      <Badge tone={STATUS_TONE[o.status]}>{statusLabel(o.status)}</Badge>
                    </div>
                    <p className="mt-1 text-xs font-bold text-slate-500" dir="ltr">{o.reference}</p>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">{new Date(o.createdAt).toLocaleDateString(locale === "ar" ? "ar" : "en-US")}</p>
                    {o.status === "rejected" && o.adminNote && <p className="mt-2 text-sm font-semibold text-red-700">{o.adminNote}</p>}
                    {o.status === "approved" && <p className="mt-2 text-sm font-bold text-emerald-700">+{o.grantSnapshot} {t.billing.oneSurvey}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </PageWrap>
  );
}
