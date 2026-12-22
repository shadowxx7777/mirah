import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { AXES, type AxisKey } from "@shared/axes";
import { PageWrap } from "../components/Layout";
import { Alert, Button, Card, Field, Input, Stars } from "../components/ui";
import { api, errorText } from "../lib/api";
import { useApp } from "../store";

export function CreateSurveyPage() {
  const { t, locale, navigate } = useApp();
  const [title, setTitle] = useState("");
  const [scores, setScores] = useState<Partial<Record<AxisKey, number>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const missing = AXES.filter((a) => !scores[a.key]);
    if (missing.length > 0) {
      setError(locale === "ar" ? `يرجى تقييم نفسك على كل المحاور (${missing.length} متبقٍ)` : `Please rate yourself on all axes (${missing.length} left)`);
      return;
    }
    setBusy(true); setError("");
    try {
      const survey = await api.createSurvey({ title, selfRatings: scores as Record<string, number> });
      navigate(`/dashboard/surveys/${survey.id}`);
    } catch (err) {
      setError(errorText(t, err));
    } finally { setBusy(false); }
  }

  return (
    <PageWrap narrow>
      <button className="inline-flex items-center gap-1.5 text-sm font-bold text-soft-600 hover:underline cursor-pointer mb-4" onClick={() => navigate("/dashboard")}>
        <ArrowRight size={16} className="rotate-180" /> {t.manage.back}
      </button>
      <h1 className="text-3xl font-black text-navy-900">{t.createSurvey.title}</h1>
      <p className="mt-2 text-slate-600 leading-relaxed">{t.createSurvey.sub}</p>

      <Card className="mt-6 p-6 md:p-8">
        {error && <div className="mb-5"><Alert>{error}</Alert></div>}
        <Field label={t.createSurvey.surveyTitle}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.createSurvey.surveyTitlePh} maxLength={120} />
        </Field>

        <h2 className="mt-8 text-xl font-black text-navy-900">{t.createSurvey.selfTitle}</h2>
        <p className="text-sm text-slate-500 mt-1">{t.createSurvey.selfSub}</p>
        <div className="mt-4 divide-y divide-line">
          {AXES.map((a) => (
            <div key={a.key} className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <div className="sm:flex-1">
                <p className="font-extrabold text-navy-900">{locale === "ar" ? a.ar : a.en}</p>
                <p className="text-xs text-slate-500">{locale === "ar" ? a.hintAr : a.hintEn}</p>
              </div>
              <Stars value={scores[a.key] ?? 0} onChange={(v) => setScores((s) => ({ ...s, [a.key]: v }))} />
              <span className="sm:w-8 text-center font-black text-navy-800" dir="ltr">{scores[a.key] ?? "–"}/5</span>
            </div>
          ))}
        </div>

        <Button size="lg" className="mt-7 w-full" onClick={() => void submit()} disabled={busy}>{t.createSurvey.submit}</Button>
      </Card>
    </PageWrap>
  );
}
