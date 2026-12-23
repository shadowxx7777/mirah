import { ArrowRight, BarChart3, Check, Copy, KeyRound, PauseCircle, PlayCircle, Send, Trash2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { AXES, type AxisKey } from "@shared/axes";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, ConfirmInline, ProgressBar, Spinner, Stars } from "../components/ui";
import { api, errorText, type ReportData, type Survey } from "../lib/api";
import { useApp } from "../store";

export function ManageSurveyPage({ id }: { id: string }) {
  const { t, locale, navigate } = useApp();
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [scores, setScores] = useState<Partial<Record<AxisKey, number>>>({});
  const [savedMsg, setSavedMsg] = useState(false);
  const [qrSrc, setQrSrc] = useState("");
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [s, r] = await Promise.all([api.getSurvey(id), api.report(id)]);
      setSurvey(s);
      setReport(r);
      setScores((s.selfRatings ?? {}) as Partial<Record<AxisKey, number>>);
    } catch (err) {
      setError(errorText(t, err));
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [id]);

  useEffect(() => {
    if (!survey) return;
    QRCode.toDataURL(`${window.location.origin}/r/${survey.token}`, { width: 360, margin: 2, color: { dark: "#0A2450", light: "#ffffff" } })
      .then(setQrSrc)
      .catch(() => setQrSrc(""));
  }, [survey?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <PageWrap><Spinner label={t.common.loading} /></PageWrap>;
  if (!survey) return <PageWrap narrow><Alert>{error || t.errors.NOT_FOUND}</Alert></PageWrap>;

  const url = `${window.location.origin}/r/${survey.token}`;
  const minResp = report?.minRespondents ?? 5;
  const remainingToMin = Math.max(0, minResp - survey.responseCount);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await fn(); await load(); }
    catch (err) { setError(errorText(t, err)); }
    finally { setBusy(false); }
  }

  async function copyLink() {
    try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const shareText = encodeURIComponent(`${t.manage.shareBox}: ${url}`);

  return (
    <PageWrap narrow>
      <button className="inline-flex items-center gap-1.5 text-sm font-bold text-soft-600 hover:underline cursor-pointer mb-4" onClick={() => navigate("/dashboard")}>
        <ArrowRight size={16} className="rotate-180" /> {t.manage.back}
      </button>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl md:text-3xl font-black text-navy-900">{survey.title || t.dashboard.untitled}</h1>
        <Badge tone={survey.status === "active" ? "green" : "amber"}>{survey.status === "active" ? t.dashboard.active : t.dashboard.closed}</Badge>
        <Badge tone="soft">{t.kinds[survey.kind as keyof typeof t.kinds] ?? survey.kind}</Badge>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}

      <Card className="mt-6 p-6">
        <h2 className="font-extrabold text-navy-900">{t.manage.shareBox}</h2>
        <div className="mt-3 flex flex-col sm:flex-row gap-2">
          <code className="flex-1 rounded-2xl bg-mist border border-line px-4 py-3 text-sm font-bold text-navy-800 truncate" dir="ltr">{url}</code>
          <Button onClick={() => void copyLink()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? t.common.copied : t.common.copy}</Button>
        </div>
        <div className="mt-4 flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-slate-500">{t.manage.shareVia}:</span>
          <a className="rounded-xl bg-[#25D366] text-white px-3 py-1.5 text-sm font-bold" href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <a className="rounded-xl bg-[#229ED9] text-white px-3 py-1.5 text-sm font-bold" href={`https://t.me/share/url?url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">Telegram</a>
          <a className="rounded-xl bg-navy-800 text-white px-3 py-1.5 text-sm font-bold inline-flex items-center gap-1" href={`mailto:?subject=MIRAH&body=${shareText}`}>
            <Send size={14} /> Email
          </a>
        </div>
        {qrSrc && (
          <div className="mt-6 text-center">
            <p className="font-extrabold text-navy-900">{t.manage.qrT}</p>
            <img src={qrSrc} alt="QR" className="mx-auto mt-2 w-44 h-44 rounded-2xl border border-line bg-white p-1.5" />
            <p className="mt-1.5 text-xs font-semibold text-slate-500">{t.manage.qrSub}</p>
          </div>
        )}

        <div className="mt-7">
          <div className="flex items-baseline justify-between text-sm font-bold text-navy-800">
            <span>{survey.responseCount} / {minResp} {t.manage.waiting}</span>
            <span>{remainingToMin} {t.manage.untilReport}</span>
          </div>
          <div className="mt-2"><ProgressBar value={survey.responseCount} max={minResp} /></div>
        </div>

        <Button className="mt-6 w-full" size="lg" onClick={() => navigate(survey.kind === "personality" ? `/dashboard/surveys/${survey.id}/report` : `/dashboard/surveys/${survey.id}/results`)}>
          <BarChart3 size={18} /> {survey.kind === "personality" ? t.common.viewReport : t.results.openBtn}
        </Button>
      </Card>

      {survey.kind !== "personality" && (survey.questions?.length ?? 0) > 0 && (
        <Card className="mt-5 p-6">
          <h2 className="font-extrabold text-navy-900">{t.builder.previewQ} ({survey.questions.length})</h2>
          <ol className="mt-3 space-y-2">
            {survey.questions.map((q, i) => (
              <li key={q.id} className="flex items-center justify-between gap-3 rounded-2xl bg-mist border border-line px-4 py-2.5">
                <span className="text-sm font-bold text-navy-900"><span dir="ltr">{i + 1}.</span> {locale === "ar" ? q.ar : q.en}</span>
                <Badge tone="soft">{t.qtypes[q.type]}</Badge>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {survey.kind === "personality" && (
      <Card className="mt-5 p-6">
        <h2 className="font-extrabold text-navy-900">{t.manage.selfEdit}</h2>
        {savedMsg && <div className="mt-3"><Alert tone="green">{t.manage.savedSelf}</Alert></div>}
        <div className="mt-4 divide-y divide-line">
          {AXES.map((a) => (
            <div key={a.key} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <p className="sm:flex-1 font-bold text-navy-900">{locale === "ar" ? a.ar : a.en}</p>
              <Stars value={scores[a.key] ?? 0} onChange={(v) => setScores((s) => ({ ...s, [a.key]: v }))} size={26} />
            </div>
          ))}
        </div>
        <Button className="mt-5" disabled={busy || AXES.some((a) => !scores[a.key])} onClick={() => void act(async () => {
          await api.updateSelfRatings(survey.id, scores as Record<string, number>);
          setSavedMsg(true);
          setTimeout(() => setSavedMsg(false), 3000);
        })}>{t.manage.saveSelf}</Button>
      </Card>
      )}

      <Card className="mt-5 p-6 space-y-5">
        <h2 className="font-extrabold text-navy-900">{t.manage.danger}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" disabled={busy} onClick={() => void act(() => api.setSurveyStatus(survey.id, survey.status === "active" ? "closed" : "active"))}>
            {survey.status === "active" ? <><PauseCircle size={17} />{t.manage.closeSurvey}</> : <><PlayCircle size={17} />{t.manage.openSurvey}</>}
          </Button>
          {!confirmRegen && (
            <Button variant="soft" disabled={busy} onClick={() => setConfirmRegen(true)}><KeyRound size={16} />{t.manage.regen}</Button>
          )}
          {!confirmDelete && (
            <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={16} />{t.manage.deleteSurvey}</Button>
          )}
        </div>
        {confirmRegen && (
          <ConfirmInline
            message={t.manage.regenWarn}
            confirmLabel={t.manage.regen}
            cancelLabel={t.common.cancel}
            onCancel={() => setConfirmRegen(false)}
            onConfirm={() => { setConfirmRegen(false); void act(() => api.regenerateToken(survey.id)); }}
          />
        )}
        {confirmDelete && (
          <ConfirmInline
            danger
            message={t.manage.deleteWarn}
            confirmLabel={t.common.delete}
            cancelLabel={t.common.cancel}
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => void act(async () => { await api.deleteSurvey(survey.id); navigate("/dashboard"); })}
          />
        )}
      </Card>
    </PageWrap>
  );
}
