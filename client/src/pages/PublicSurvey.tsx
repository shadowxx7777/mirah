import { CheckCircle2, Eye, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { AXES, type AxisKey } from "@shared/axes";
import type { StoredQuestion } from "@shared/surveyTemplates";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, Field, Input, Spinner, Stars, Textarea } from "../components/ui";
import { api, errorText, type StoredQuestion as ApiQ } from "../lib/api";
import { useApp } from "../store";

function respondentTokenFor(token: string): string {
  const key = `mirah:resp:${token}`;
  try {
    let v = localStorage.getItem(key);
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return `anon-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  }
}

type AnswerValue = number | string | boolean;

export function PublicSurveyPage({ token }: { token: string }) {
  const { t, locale } = useApp();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [ownerFirstName, setOwnerFirstName] = useState("");
  const [title, setTitle] = useState("");
  const [closed, setClosed] = useState(false);
  const [kind, setKind] = useState("personality");
  const [questions, setQuestions] = useState<StoredQuestion[]>([]);
  const [scores, setScores] = useState<Partial<Record<AxisKey, number>>>({});
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [revealName, setRevealName] = useState(false);
  const [raterName, setRaterName] = useState("");
  const [comment, setComment] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alreadyMsg, setAlreadyMsg] = useState(false);

  useEffect(() => {
    api.publicSurvey(token)
      .then((s) => {
        setOwnerFirstName(s.ownerFirstName);
        setTitle(s.title);
        setClosed(s.status !== "active");
        setKind(s.kind || "personality");
        setQuestions((s.questions ?? []) as ApiQ[]);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) return <PageWrap narrow><Spinner label={t.common.loading} /></PageWrap>;
  if (notFound) return <PageWrap narrow><Alert>{t.errors.NOT_FOUND}</Alert></PageWrap>;

  if (done) {
    return (
      <PageWrap narrow>
        <Card className="p-8 text-center">
          <CheckCircle2 size={56} className="mx-auto text-emerald-500" />
          <h1 className="mt-4 text-2xl font-black text-navy-900">{t.publicSurvey.thanksT}</h1>
          <p className="mt-2 text-slate-600 leading-relaxed">{t.publicSurvey.thanksD}</p>
        </Card>
      </PageWrap>
    );
  }

  const isPersonality = kind === "personality";

  async function submit() {
    if (revealName && raterName.trim().length < 2) {
      setError(locale === "ar" ? "أدخل الاسم الذي تريد إظهاره، أو اختر «إخفاء هويتي»" : "Enter the name you want to show, or choose “Hide my identity”");
      return;
    }
    if (isPersonality) {
      const missing = AXES.filter((a) => !scores[a.key]);
      if (missing.length > 0) {
        setError(locale === "ar" ? `يرجى تقييم كل المحاور (${missing.length} متبقٍ)` : `Please rate all axes (${missing.length} left)`);
        return;
      }
    } else {
      const missingQ = questions.filter((q) => {
        if (!q.required) return false;
        const v = answers[q.id];
        if (v === undefined || v === null) return true;
        if (typeof v === "string" && v.trim() === "") return true;
        return false;
      });
      if (missingQ.length > 0) {
        setError(locale === "ar" ? `يرجى الإجابة على الأسئلة المطلوبة (${missingQ.length} متبقٍ)` : `Please answer the required questions (${missingQ.length} left)`);
        return;
      }
    }
    setBusy(true); setError("");
    try {
      await api.submitResponse(token, {
        scores: isPersonality ? (scores as Record<string, number>) : {},
        answers: isPersonality ? {} : answers,
        comment,
        respondentToken: respondentTokenFor(token),
        website,
        revealName,
        raterName: revealName ? raterName.trim() : "",
      });
      setDone(true);
    } catch (err) {
      const msg = errorText(t, err);
      if (msg.includes("مسبقاً") || msg.toLowerCase().includes("already")) setAlreadyMsg(true);
      setError(msg);
    } finally { setBusy(false); }
  }

  function setAnswer(id: string, v: AnswerValue) {
    setAnswers((a) => ({ ...a, [id]: v }));
  }

  return (
    <PageWrap narrow>
      <Card className="p-6 md:p-8">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-soft-100 text-navy-800"><Eye size={22} /></span>
          <div>
            <p className="text-sm font-bold text-soft-600">{t.publicSurvey.evaluating}</p>
            <h1 className="text-xl md:text-2xl font-black text-navy-900 leading-snug">
              {title || `${t.publicSurvey.ofName} ${ownerFirstName}`}
            </h1>
            {title && <p className="font-bold text-slate-600">{ownerFirstName}</p>}
          </div>
        </div>

        <div className="mt-4 rounded-2xl bg-soft-100 border border-soft-200 px-4 py-3 flex gap-2 text-sm font-semibold text-navy-800 leading-relaxed">
          <Lock size={18} className="shrink-0 mt-0.5 text-soft-600" />
          <span>{t.publicSurvey.intro}</span>
        </div>

        {closed ? (
          <div className="mt-6"><Alert tone="soft">{t.publicSurvey.closedMsg}</Alert></div>
        ) : alreadyMsg ? (
          <div className="mt-6"><Alert tone="green">{t.errors.ALREADY_SUBMITTED}</Alert></div>
        ) : (
          <>
            <div className="mt-6">
              <p className="font-extrabold text-navy-900 mb-2.5">{t.publicSurvey.identityT}</p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRevealName(false)}
                  className={`text-start rounded-2xl border-2 p-4 cursor-pointer transition ${!revealName ? "border-navy-800 bg-soft-100" : "border-line bg-white hover:border-soft-300"}`}
                >
                  <span className="flex items-center gap-2 font-extrabold text-navy-900"><Lock size={17} className="text-soft-600" />{t.publicSurvey.identityHide}</span>
                  <span className="block mt-1 text-xs leading-relaxed text-slate-600">{t.publicSurvey.identityHideDesc}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRevealName(true)}
                  className={`text-start rounded-2xl border-2 p-4 cursor-pointer transition ${revealName ? "border-navy-800 bg-soft-100" : "border-line bg-white hover:border-soft-300"}`}
                >
                  <span className="flex items-center gap-2 font-extrabold text-navy-900"><Eye size={17} className="text-soft-600" />{t.publicSurvey.identityShow}</span>
                  <span className="block mt-1 text-xs leading-relaxed text-slate-600">{t.publicSurvey.identityShowDesc}</span>
                </button>
              </div>
              {revealName && (
                <div className="mt-3 space-y-2">
                  <Field label={t.publicSurvey.yourName}>
                    <Input value={raterName} onChange={(e) => setRaterName(e.target.value)} placeholder={t.publicSurvey.yourNamePh} maxLength={60} />
                  </Field>
                  <Alert tone="soft">{t.publicSurvey.nameWarn}</Alert>
                </div>
              )}
            </div>

            {error && <div className="mt-4"><Alert>{error}</Alert></div>}

            {isPersonality ? (
              <>
                <p className="mt-5 text-sm font-bold text-slate-600">{t.publicSurvey.rateEach}</p>
                <div className="mt-4 space-y-1 divide-y divide-line">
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
              </>
            ) : (
              <div className="mt-5 space-y-6">
                {questions.map((q, idx) => {
                  const qText = locale === "ar" ? q.ar : q.en;
                  const val = answers[q.id];
                  return (
                    <div key={q.id} className="rounded-3xl border border-line bg-mist p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-extrabold text-navy-900 leading-relaxed">
                          <span dir="ltr">{idx + 1}.</span> {qText}
                          {q.required && <span className="text-red-500"> *</span>}
                        </p>
                        <Badge tone="soft">{t.qtypes[q.type]}</Badge>
                      </div>
                      {q.type === "rating" && (
                        <div className="mt-3 flex items-center gap-3">
                          <Stars value={typeof val === "number" ? val : 0} onChange={(v) => setAnswer(q.id, v)} />
                          <span className="font-black text-navy-800" dir="ltr">{typeof val === "number" ? `${val}/5` : "–/5"}</span>
                        </div>
                      )}
                      {q.type === "choice" && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(q.options ?? []).map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => setAnswer(q.id, o.id)}
                              className={`rounded-full px-4 py-2 text-sm font-extrabold cursor-pointer transition border ${val === o.id ? "bg-navy-800 text-white border-navy-800 shadow-card" : "bg-white text-navy-800 border-line hover:border-soft-400"}`}
                            >
                              {locale === "ar" ? o.ar : o.en}
                            </button>
                          ))}
                        </div>
                      )}
                      {q.type === "yesno" && (
                        <div className="mt-3 flex gap-2">
                          {[true, false].map((b) => (
                            <button
                              key={String(b)}
                              type="button"
                              onClick={() => setAnswer(q.id, b)}
                              className={`rounded-full px-6 py-2.5 text-sm font-extrabold cursor-pointer transition border ${val === b ? "bg-navy-800 text-white border-navy-800 shadow-card" : "bg-white text-navy-800 border-line hover:border-soft-400"}`}
                            >
                              {b ? t.results.yes : t.results.no}
                            </button>
                          ))}
                        </div>
                      )}
                      {q.type === "text" && (
                        <Textarea
                          className="mt-3 bg-white"
                          rows={3}
                          maxLength={2000}
                          value={typeof val === "string" ? val : ""}
                          onChange={(e) => setAnswer(q.id, e.target.value)}
                          placeholder={t.publicSurvey.textPh}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5">
              <Field label={t.publicSurvey.commentT}>
                <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder={t.publicSurvey.commentPh} />
              </Field>
            </div>

            <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", opacity: 0, height: 0, overflow: "hidden" }}>
              <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            </div>

            <Button size="lg" className="mt-6 w-full" onClick={() => void submit()} disabled={busy}>
              {t.publicSurvey.submit}
            </Button>
          </>
        )}
      </Card>
    </PageWrap>
  );
}
