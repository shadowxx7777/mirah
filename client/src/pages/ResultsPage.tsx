import { ArrowRight, BarChart3 } from "lucide-react";
import { useEffect, useState } from "react";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, ProgressBar, Spinner } from "../components/ui";
import { api, errorText, type QuestionResult, type SurveyResultsData } from "../lib/api";
import { useApp } from "../store";

function CountBar({ label, count, max }: { label: string; count: number; max: number }) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-28 shrink-0 font-bold text-navy-900 truncate">{label}</span>
      <div className="flex-1 h-3 rounded-full bg-soft-100 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-l from-soft-500 to-navy-700 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-end font-extrabold text-navy-800" dir="ltr">{count}</span>
    </div>
  );
}

export function ResultsPage({ id }: { id: string }) {
  const { t, locale, navigate } = useApp();
  const [data, setData] = useState<SurveyResultsData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.surveyResults(id)
      .then(setData)
      .catch((e) => setError(errorText(t, e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!data && !error) return <PageWrap><Spinner label={t.common.loading} /></PageWrap>;
  if (error || !data) {
    return (
      <PageWrap narrow>
        <Alert>{error || t.errors.NOT_FOUND}</Alert>
        <Button className="mt-4" onClick={() => navigate("/dashboard")}>{t.manage.back}</Button>
      </PageWrap>
    );
  }

  const qText = (q: QuestionResult) => (locale === "ar" ? q.ar : q.en);
  const optLabel = (q: QuestionResult, optId: unknown) => {
    const o = (q.options ?? []).find((x) => x.id === optId);
    return o ? (locale === "ar" ? o.ar : o.en) : String(optId);
  };
  const answerText = (q: QuestionResult, v: number | string | boolean): string => {
    if (q.type === "rating") return `${v}/5`;
    if (q.type === "yesno") return v === true ? t.results.yes : t.results.no;
    if (q.type === "choice") return optLabel(q, v);
    return String(v);
  };

  return (
    <PageWrap>
      <button className="inline-flex items-center gap-1.5 text-sm font-bold text-soft-600 hover:underline cursor-pointer mb-4" onClick={() => navigate(`/dashboard/surveys/${id}`)}>
        <ArrowRight size={16} className="rotate-180" /> {t.manage.back}
      </button>
      <h1 className="text-3xl font-black text-navy-900 flex items-center gap-2"><BarChart3 className="text-soft-600" />{t.results.title}</h1>
      {data.title && <p className="mt-1 font-bold text-slate-600">{data.title}</p>}
      <div className="mt-3 flex flex-wrap gap-2 items-center">
        <Badge tone="navy">{t.kinds[data.kind as keyof typeof t.kinds] ?? data.kind}</Badge>
        <Badge tone="soft">{data.responseCount} {t.results.answers}</Badge>
      </div>

      {data.belowThreshold && (
        <Card className="mt-6 p-6 max-w-xl">
          <p className="font-semibold text-slate-600 leading-relaxed">{t.results.belowD}</p>
          <div className="mt-4 flex justify-between text-sm font-bold text-navy-800">
            <span>{data.responseCount} {t.report.responsesSoFar}</span>
            <span>{data.minRespondents} {t.report.needed}</span>
          </div>
          <div className="mt-2"><ProgressBar value={data.responseCount} max={data.minRespondents} /></div>
        </Card>
      )}

      <div className="mt-6 space-y-4">
        {data.questions.map((q, idx) => {
          const maxCount = Math.max(1, ...Object.values(q.counts ?? {}), q.count);
          return (
            <Card key={q.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-extrabold text-navy-900 leading-relaxed">
                  <span dir="ltr">{idx + 1}.</span> {qText(q)}
                </p>
                <Badge tone="soft">{t.qtypes[q.type as keyof typeof t.qtypes] ?? q.type}</Badge>
              </div>

              {!data.belowThreshold && q.type === "rating" && (
                <div className="mt-3 flex items-center gap-4">
                  <span className="text-3xl font-black text-navy-900" dir="ltr">{q.avg !== null ? q.avg.toFixed(1) : "–"}<span className="text-sm text-slate-400">/5</span></span>
                  <div className="flex-1 space-y-1.5">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <CountBar key={n} label={`${n}/5`} count={q.counts[String(n)] ?? 0} max={maxCount} />
                    ))}
                  </div>
                </div>
              )}
              {!data.belowThreshold && q.type === "choice" && (
                <div className="mt-3 space-y-2">
                  {(q.options ?? []).map((o) => (
                    <CountBar key={o.id} label={locale === "ar" ? o.ar : o.en} count={q.counts[o.id] ?? 0} max={maxCount} />
                  ))}
                </div>
              )}
              {!data.belowThreshold && q.type === "yesno" && (
                <div className="mt-3 space-y-2 max-w-md">
                  <CountBar label={t.results.yes} count={q.counts["yes"] ?? 0} max={maxCount} />
                  <CountBar label={t.results.no} count={q.counts["no"] ?? 0} max={maxCount} />
                </div>
              )}
              {!data.belowThreshold && q.type === "text" && q.texts.length > 0 && (
                <div className="mt-3 grid md:grid-cols-2 gap-2">
                  {q.texts.map((x, i) => (
                    <p key={i} className="rounded-2xl bg-mist border border-line px-4 py-3 text-[15px] font-medium text-navy-900 leading-relaxed">«{x}»</p>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs font-bold text-slate-400">
                {t.results.avg}: <span dir="ltr">{q.avg !== null ? q.avg.toFixed(1) : "—"}</span> · {q.count} {t.results.answers}
              </p>
            </Card>
          );
        })}
      </div>

      {data.anonymousAnswers && data.anonymousAnswers.length > 0 && (
        <Card className="mt-6 p-6">
          <h2 className="font-black text-navy-900 flex items-center gap-2"><Badge tone="soft">{data.anonymousAnswers.length}</Badge>{t.results.anonT}</h2>
          <p className="mt-1 text-xs font-semibold text-slate-500">{t.results.anonSub}</p>
          <div className="mt-4 space-y-4">
            {data.anonymousAnswers.map((n, idx) => (
              <div key={idx} className="rounded-2xl border border-line bg-mist p-4">
                <p className="font-black text-navy-900">{t.report.anonRater}</p>
                <ul className="mt-3 space-y-1.5">
                  {data.questions.map((q, i) => {
                    const v = n.answers[q.id];
                    if (v === undefined) return null;
                    return (
                      <li key={q.id} className="text-sm leading-relaxed">
                        <span className="font-bold text-navy-900"><span dir="ltr">{i + 1}.</span> {qText(q)}:</span>{" "}
                        <span className="font-semibold text-slate-700">{answerText(q, v)}</span>
                      </li>
                    );
                  })}
                </ul>
                {n.comment && <p className="mt-2 text-[15px] font-medium text-slate-700">«{n.comment}»</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {data.namedResponses.length > 0 && (
        <Card className="mt-6 p-6">
          <h2 className="font-black text-navy-900">{t.results.namedAnswersT}</h2>
          <p className="mt-1 text-xs font-semibold text-slate-500">{t.report.namedSub}</p>
          <div className="mt-4 space-y-4">
            {data.namedResponses.map((n) => (
              <div key={n.id} className="rounded-2xl border border-line bg-mist p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-black text-navy-900">{n.name}</p>
                  <span className="text-xs font-bold text-slate-400">{new Date(n.createdAt).toLocaleString(locale === "ar" ? "ar" : "en-US")}</span>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {data.questions.map((q, i) => {
                    const v = n.answers[q.id];
                    if (v === undefined) return null;
                    return (
                      <li key={q.id} className="text-sm leading-relaxed">
                        <span className="font-bold text-navy-900"><span dir="ltr">{i + 1}.</span> {qText(q)}:</span>{" "}
                        <span className="font-semibold text-slate-700">{answerText(q, v)}</span>
                      </li>
                    );
                  })}
                </ul>
                {n.comment && <p className="mt-2 text-[15px] font-medium text-slate-700">«{n.comment}»</p>}
              </div>
            ))}
          </div>
        </Card>
      )}
    </PageWrap>
  );
}
