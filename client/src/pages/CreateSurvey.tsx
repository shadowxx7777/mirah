import { ArrowRight, Briefcase, Layers, Plus, Sparkles, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { AXES, type AxisKey } from "@shared/axes";
import { GENERAL_QUESTIONS, SKILLS_QUESTIONS, type QuestionType } from "@shared/surveyTemplates";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, Field, Input, Select, Stars, Textarea } from "../components/ui";
import { api, errorText } from "../lib/api";
import { useApp } from "../store";

type Kind = "personality" | "general" | "skills" | "custom";
type QType = QuestionType;

interface DraftQ {
  text: string;
  type: QType;
  optionsText: string;
  required: boolean;
}

export function CreateSurveyPage() {
  const { t, locale, navigate } = useApp();
  const [kind, setKind] = useState<Kind>("personality");
  const [title, setTitle] = useState("");
  const [scores, setScores] = useState<Partial<Record<AxisKey, number>>>({});
  const [drafts, setDrafts] = useState<DraftQ[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const kindCards: { key: Kind; icon: React.ElementType; title: string; desc: string }[] = [
    { key: "personality", icon: UserRound, title: t.kinds.personality, desc: t.kinds.personalityDesc },
    { key: "general", icon: Layers, title: t.kinds.general, desc: t.kinds.generalDesc },
    { key: "skills", icon: Briefcase, title: t.kinds.skills, desc: t.kinds.skillsDesc },
    { key: "custom", icon: Sparkles, title: t.kinds.custom, desc: t.kinds.customDesc },
  ];

  const templateQs = kind === "general" ? GENERAL_QUESTIONS : kind === "skills" ? SKILLS_QUESTIONS : [];

  function addDraft(type: QType = "rating") {
    setDrafts((d) => [...d, { text: "", type, optionsText: "", required: true }]);
  }

  function updateDraft(i: number, patch: Partial<DraftQ>) {
    setDrafts((d) => d.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  }

  async function submit() {
    setBusy(true); setError("");
    try {
      if (kind === "personality") {
        const missing = AXES.filter((a) => !scores[a.key]);
        if (missing.length > 0) {
          setError(locale === "ar" ? `قيّم نفسك على كل المحاور (${missing.length} متبقٍ)` : `Rate yourself on all axes (${missing.length} left)`);
          setBusy(false);
          return;
        }
        const survey = await api.createSurvey({ title, kind, selfRatings: scores as Record<string, number> });
        navigate(`/dashboard/surveys/${survey.id}`);
        return;
      }
      if (kind === "custom") {
        if (drafts.length === 0) { setError(t.builder.minOne); setBusy(false); return; }
        for (const q of drafts) {
          if (q.type === "choice") {
            const opts = q.optionsText.split(",").map((s) => s.trim()).filter(Boolean);
            if (opts.length < 2) { setError(t.builder.choiceMin); setBusy(false); return; }
          }
          if (!q.text.trim()) { setError(t.builder.minOne); setBusy(false); return; }
        }
        const survey = await api.createSurvey({
          title,
          kind,
          questions: drafts.map((q) => ({
            text: q.text.trim(),
            type: q.type,
            required: q.required,
            options: q.type === "choice" ? q.optionsText.split(",").map((s) => s.trim()).filter(Boolean) : [],
          })),
        });
        navigate(`/dashboard/surveys/${survey.id}`);
        return;
      }
      const survey = await api.createSurvey({ title, kind });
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

        <p className="font-extrabold text-navy-900 mb-3">{t.builder.typeTitle}</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {kindCards.map((kc) => (
            <button
              key={kc.key}
              type="button"
              onClick={() => setKind(kc.key)}
              className={`text-start rounded-3xl border-2 p-4 cursor-pointer transition ${kind === kc.key ? "border-soft-500 bg-soft-100 shadow-card" : "border-line bg-white hover:border-soft-300"}`}
            >
              <span className="flex items-center gap-2 font-extrabold text-navy-900">
                <kc.icon size={20} className={kind === kc.key ? "text-soft-600" : "text-slate-400"} />
                {kc.title}
              </span>
              <span className="block mt-1 text-xs leading-relaxed text-slate-600">{kc.desc}</span>
            </button>
          ))}
        </div>

        <div className="mt-6">
          <Field label={t.createSurvey.surveyTitle}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.createSurvey.surveyTitlePh} maxLength={120} />
          </Field>
        </div>

        {kind === "personality" && (
          <>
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
          </>
        )}

        {(kind === "general" || kind === "skills") && (
          <>
            <Alert tone="soft">
              <span>{t.builder.templateNote} — <b>{t.builder.questionsCount.replace("{n}", String(templateQs.length))}</b></span>
            </Alert>
            <h2 className="mt-6 text-lg font-black text-navy-900">{t.builder.previewQ}</h2>
            <ol className="mt-3 space-y-2">
              {templateQs.map((q, i) => (
                <li key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-mist border border-line px-4 py-2.5">
                  <span className="text-sm font-bold text-navy-900">{i + 1}. {locale === "ar" ? q.ar : q.en}</span>
                  <Badge tone="soft">{t.qtypes[q.type]}</Badge>
                </li>
              ))}
            </ol>
            <Button size="lg" className="mt-7 w-full" onClick={() => void submit()} disabled={busy}>{t.builder.submitTemplate}</Button>
          </>
        )}

        {kind === "custom" && (
          <>
            <div className="mt-6 space-y-4">
              {drafts.map((q, i) => (
                <div key={i} className="rounded-3xl border border-line bg-mist p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-navy-900">{i + 1}</span>
                    <button type="button" onClick={() => setDrafts((d) => d.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline cursor-pointer">
                      <Trash2 size={14} /> {t.builder.removeQ}
                    </button>
                  </div>
                  <Field label={t.builder.questionText}>
                    <Input value={q.text} onChange={(e) => updateDraft(i, { text: e.target.value })} maxLength={300} />
                  </Field>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Field label={t.builder.questionType}>
                      <Select value={q.type} onChange={(e) => updateDraft(i, { type: e.target.value as QType })}>
                        <option value="rating">{t.qtypes.rating}</option>
                        <option value="choice">{t.qtypes.choice}</option>
                        <option value="yesno">{t.qtypes.yesno}</option>
                        <option value="text">{t.qtypes.text}</option>
                      </Select>
                    </Field>
                    <label className="flex items-end gap-2 pb-3 cursor-pointer">
                      <input type="checkbox" checked={q.required} onChange={(e) => updateDraft(i, { required: e.target.checked })} className="h-5 w-5 accent-[#C9A227]" />
                      <span className="text-sm font-bold text-navy-900">{t.builder.required}</span>
                    </label>
                  </div>
                  {q.type === "choice" && (
                    <Field label={t.builder.options} hint={t.builder.optionsHint}>
                      <Textarea value={q.optionsText} onChange={(e) => updateDraft(i, { optionsText: e.target.value })} rows={2} />
                    </Field>
                  )}
                </div>
              ))}
            </div>
            <Button variant="soft" className="mt-4 w-full" onClick={() => addDraft()}>
              <Plus size={17} /> {t.builder.addQuestion}
            </Button>
            <Button size="lg" className="mt-4 w-full" onClick={() => void submit()} disabled={busy || drafts.length === 0}>
              {t.builder.submitCustom}
            </Button>
          </>
        )}
      </Card>
    </PageWrap>
  );
}
