import { ArrowRight, Flag, Info, Lightbulb, MessageSquareQuote } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis,
  Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { AXES } from "@shared/axes";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, ProgressBar, Spinner } from "../components/ui";
import { api, errorText, type ReportData } from "../lib/api";
import { useApp } from "../store";

const CAT_TONE: Record<string, "red" | "green" | "soft" | "amber"> = {
  "blind-spot": "amber",
  "hidden-strength": "green",
  "common-ground": "soft",
  "slight-gap": "soft",
};

export function ReportPage({ id }: { id: string }) {
  const { t, locale, navigate } = useApp();
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [flagBusy, setFlagBusy] = useState("");

  useEffect(() => {
    api.report(id)
      .then(setReport)
      .catch((e) => setError(errorText(t, e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const axisLabel = (key: string) => {
    const a = AXES.find((x) => x.key === key);
    return a ? (locale === "ar" ? a.ar : a.en) : key;
  };

  const chartData = useMemo(() => {
    if (!report) return [];
    return report.comparisons.map((c) => ({
      axis: axisLabel(c.axis),
      self: c.self,
      others: c.others,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, locale]);

  const meanSelf = report && report.comparisons.length
    ? Math.round((report.comparisons.reduce((s, c) => s + c.self, 0) / report.comparisons.length) * 10) / 10
    : 0;
  const meanOthers = report && report.comparisons.length
    ? Math.round((report.comparisons.reduce((s, c) => s + c.others, 0) / report.comparisons.length) * 10) / 10
    : 0;

  function insightText(ins: { kind: string; axis?: string; value?: number }): string {
    const axis = ins.axis ? axisLabel(ins.axis) : "";
    const value = ins.value?.toFixed(1) ?? "";
    switch (ins.kind) {
      case "top-strength-others": return t.report.insightTop.replace("{axis}", axis).replace("{value}", value);
      case "hidden-strength": return t.report.insightHidden.replace("{axis}", axis).replace("{value}", value);
      case "blind-spot": return t.report.insightBlind.replace("{axis}", axis).replace("{value}", value);
      case "common-ground": return t.report.insightCommon.replace("{axis}", axis);
      case "overall-agreement": return t.report.insightAgree.replace("{value}", value);
      case "growth-focus": return t.report.insightGrowth.replace("{axis}", axis);
      default: return "";
    }
  }

  const catLabel = (cat: string) => {
    switch (cat) {
      case "blind-spot": return t.report.catBlind;
      case "hidden-strength": return t.report.catHidden;
      case "common-ground": return t.report.catCommon;
      default: return t.report.catSlight;
    }
  };

  async function flag(commentId: string) {
    setFlagBusy(commentId);
    try {
      await api.flagComment(commentId);
      setFlagged((prev) => new Set(prev).add(commentId));
    } catch {
      /* keep quiet in UI; admin still receives via retry */
    } finally { setFlagBusy(""); }
  }

  if (loading) return <PageWrap><Spinner label={t.common.loading} /></PageWrap>;
  if (error || !report) {
    return (
      <PageWrap narrow>
        <Alert>{error || t.errors.NOT_FOUND}</Alert>
        <Button className="mt-4" onClick={() => navigate("/dashboard")}>{t.manage.back}</Button>
      </PageWrap>
    );
  }

  return (
    <PageWrap>
      <button className="inline-flex items-center gap-1.5 text-sm font-bold text-soft-600 hover:underline cursor-pointer mb-4" onClick={() => navigate(`/dashboard/surveys/${id}`)}>
        <ArrowRight size={16} className="rotate-180" /> {t.manage.back}
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black text-navy-900">{t.report.title}</h1>
          {report.title && <p className="mt-1 font-bold text-slate-600">{report.title}</p>}
          <p className="mt-1 text-slate-600">{t.report.sub}</p>
        </div>
        <Button variant="soft" onClick={() => window.print()}>{t.report.printBtn}</Button>
      </div>

      {report.belowThreshold ? (
        <Card className="mt-7 p-7 max-w-xl">
          <h2 className="text-xl font-black text-navy-900">{t.report.belowT}</h2>
          <p className="mt-2 text-slate-600 leading-relaxed">{t.report.belowD}</p>
          <div className="mt-5">
            <div className="flex justify-between text-sm font-bold text-navy-800">
              <span>{report.responseCount} {t.report.responsesSoFar}</span>
              <span>{report.minRespondents} {t.report.needed}</span>
            </div>
            <div className="mt-2"><ProgressBar value={report.responseCount} max={report.minRespondents} /></div>
          </div>
        </Card>
      ) : (
        <>
          <div className="mt-7 grid sm:grid-cols-3 gap-4">
            <Card className="p-5 text-center">
              <p className="text-sm font-bold text-slate-500">{t.report.responsesSoFar}</p>
              <p className="mt-1 text-3xl font-black text-navy-900" dir="ltr">{report.responseCount}</p>
            </Card>
            <Card className="p-5 text-center">
              <p className="text-sm font-bold text-slate-500">{t.report.meanSelf}</p>
              <p className="mt-1 text-3xl font-black text-navy-900" dir="ltr">{meanSelf.toFixed(1)}<span className="text-base text-slate-400">/5</span></p>
            </Card>
            <Card className="p-5 text-center">
              <p className="text-sm font-bold text-slate-500">{t.report.meanOthers}</p>
              <p className="mt-1 text-3xl font-black text-soft-600" dir="ltr">{meanOthers.toFixed(1)}<span className="text-base text-slate-400">/5</span></p>
            </Card>
          </div>

          <Card className="mt-5 p-6">
            <h2 className="font-black text-navy-900 flex items-center gap-2"><Lightbulb size={20} className="text-amber-500" />{t.report.insightsT}</h2>
            <ul className="mt-4 space-y-3">
              {report.insights.map((ins, i) => (
                <li key={i} className="rounded-2xl bg-soft-100 border border-soft-200 px-4 py-3 text-[15px] font-semibold text-navy-900 leading-relaxed">
                  {insightText(ins)}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="mt-5 p-6">
            <h2 className="font-black text-navy-900 mb-4">{t.report.chartsT}</h2>
            <div className="grid lg:grid-cols-2 gap-8">
              <div>
                <p className="text-sm font-extrabold text-slate-600 mb-2 text-center">{t.report.chartRadar}</p>
                <div dir="ltr">
                  <ResponsiveContainer width="100%" height={330}>
                    <RadarChart data={chartData} outerRadius="72%">
                      <PolarGrid stroke="#d6e6f8" />
                      <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "#12315f", fontWeight: 700 }} />
                      <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fontSize: 10, fill: "#64748b" }} />
                      <Radar name={t.report.chartSelf} dataKey="self" stroke="#0A2450" fill="#0A2450" fillOpacity={0.28} strokeWidth={2} />
                      <Radar name={t.report.chartOthers} dataKey="others" stroke="#3B82C4" fill="#3B82C4" fillOpacity={0.35} strokeWidth={2} />
                      <Legend />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div>
                <p className="text-sm font-extrabold text-slate-600 mb-2 text-center">{t.report.chartCompare}</p>
                <div dir="ltr">
                  <ResponsiveContainer width="100%" height={330}>
                    <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="axis" width={92} tick={{ fontSize: 11, fill: "#12315f", fontWeight: 700 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="self" name={t.report.chartSelf} fill="#0A2450" radius={[0, 6, 6, 0]} barSize={12} />
                      <Bar dataKey="others" name={t.report.chartOthers} fill="#3B82C4" radius={[0, 6, 6, 0]} barSize={12} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </Card>

          <Card className="mt-5 p-6 overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-slate-500 border-b border-line">
                  <th className="py-2 text-start font-extrabold">{t.report.colAxis}</th>
                  <th className="py-2 text-center font-extrabold">{t.report.colSelf}</th>
                  <th className="py-2 text-center font-extrabold">{t.report.colOthers}</th>
                  <th className="py-2 text-center font-extrabold">{t.report.colGap}</th>
                  <th className="py-2 text-start font-extrabold">{t.report.catBlind} / {t.report.catHidden} / {t.report.catCommon}</th>
                </tr>
              </thead>
              <tbody>
                {report.comparisons.map((c) => (
                  <tr key={c.axis} className="border-b border-line/70 last:border-0">
                    <td className="py-2.5 font-bold text-navy-900">{axisLabel(c.axis)}</td>
                    <td className="py-2.5 text-center font-extrabold" dir="ltr">{c.self}</td>
                    <td className="py-2.5 text-center font-extrabold text-soft-600" dir="ltr">{c.others.toFixed(1)}</td>
                    <td className="py-2.5 text-center font-bold" dir="ltr">{c.gap > 0 ? "+" : ""}{c.gap.toFixed(1)}</td>
                    <td className="py-2.5"><Badge tone={CAT_TONE[c.category]}>{catLabel(c.category)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card className="mt-5 p-6">
            <h2 className="font-black text-navy-900 flex items-center gap-2"><MessageSquareQuote size={20} className="text-soft-600" />{t.report.commentsT}</h2>
            <p className="mt-1 text-xs text-slate-500 font-semibold">{t.report.commentsSub}</p>
            {report.comments.length === 0 ? (
              <p className="mt-4 text-slate-500 font-semibold">{t.report.noComments}</p>
            ) : (
              <div className="mt-4 grid md:grid-cols-2 gap-3">
                {report.comments.map((c) => (
                  <div key={c.id} className="rounded-2xl bg-mist border border-line p-4">
                    <p className="text-[15px] leading-relaxed text-navy-900 font-medium">«{c.text}»</p>
                    <div className="mt-3 flex items-center justify-between">
                      {flagged.has(c.id) ? (
                        <span className="text-xs font-bold text-amber-700">{t.report.flagged}</span>
                      ) : (
                        <button disabled={flagBusy === c.id} onClick={() => void flag(c.id)} className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-red-600 cursor-pointer disabled:opacity-50">
                          <Flag size={13} /> {t.report.flag}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {report.namedResponses && report.namedResponses.length > 0 && (
        <Card className="mt-5 p-6">
          <h2 className="font-black text-navy-900 flex items-center gap-2"><Badge tone="navy">{report.namedResponses.length}</Badge>{t.report.namedT}</h2>
          <p className="mt-1 text-xs font-semibold text-slate-500 leading-relaxed">{t.report.namedSub}</p>
          <div className="mt-4 space-y-4">
            {report.namedResponses.map((n) => (
              <div key={n.id} className="rounded-2xl border border-line bg-mist p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-black text-navy-900">{n.name}</p>
                  <span className="text-xs font-bold text-slate-400">{new Date(n.createdAt).toLocaleString(locale === "ar" ? "ar" : "en-US")}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {AXES.map((a) => (
                    <span key={a.key} className="inline-flex items-center gap-1 rounded-full bg-white border border-line px-2.5 py-1 text-xs font-bold text-navy-800">
                      {axisLabel(a.key)} <b dir="ltr">{n.scores[a.key] ?? "–"}/5</b>
                    </span>
                  ))}
                </div>
                {n.comment && <p className="mt-3 text-[15px] leading-relaxed text-slate-700 font-medium">«{n.comment}»</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {report.anonymousResponses && report.anonymousResponses.length > 0 && (
        <Card className="mt-5 p-6">
          <h2 className="font-black text-navy-900 flex items-center gap-2"><Badge tone="soft">{report.anonymousResponses.length}</Badge>{t.report.anonT}</h2>
          <p className="mt-1 text-xs font-semibold text-slate-500 leading-relaxed">{t.report.anonSub}</p>
          <div className="mt-4 space-y-4">
            {report.anonymousResponses.map((n, idx) => (
              <div key={idx} className="rounded-2xl border border-line bg-mist p-4">
                <p className="font-black text-navy-900">{t.report.anonRater}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {AXES.map((a) => (
                    <span key={a.key} className="inline-flex items-center gap-1 rounded-full bg-white border border-line px-2.5 py-1 text-xs font-bold text-navy-800">
                      {axisLabel(a.key)} <b dir="ltr">{n.scores[a.key] ?? "–"}/5</b>
                    </span>
                  ))}
                </div>
                {n.comment && <p className="mt-3 text-[15px] leading-relaxed text-slate-700 font-medium">«{n.comment}»</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="mt-6 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex gap-2 text-sm font-semibold text-amber-900 leading-relaxed">
        <Info size={18} className="shrink-0 mt-0.5" />
        <span>{t.report.disclaimer}</span>
      </div>
    </PageWrap>
  );
}
