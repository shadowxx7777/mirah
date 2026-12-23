import { ArrowRight, BarChart3, Lightbulb } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis,
  Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { AXES } from "@shared/axes";
import { PageWrap } from "../components/Layout";
import { Alert, Badge, Button, Card, ProgressBar, Spinner } from "../components/ui";
import { api, errorText, type OverallSummary } from "../lib/api";
import { useApp } from "../store";

export function SummaryPage() {
  const { t, locale, navigate } = useApp();
  const [data, setData] = useState<OverallSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.overallSummary()
      .then(setData)
      .catch((e) => setError(errorText(t, e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const axisLabel = (key: string) => {
    const a = AXES.find((x) => x.key === key);
    return a ? (locale === "ar" ? a.ar : a.en) : key;
  };

  const chartData = useMemo(
    () => (data?.comparisons ?? []).map((c) => ({ axis: axisLabel(c.axis), self: c.self, others: c.others })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, locale],
  );

  const meanSelf = data && data.comparisons.length
    ? data.comparisons.reduce((s, c) => s + c.self, 0) / data.comparisons.length : 0;
  const meanOthers = data && data.comparisons.length
    ? data.comparisons.reduce((s, c) => s + c.others, 0) / data.comparisons.length : 0;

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

  if (!data && !error) return <PageWrap><Spinner label={t.common.loading} /></PageWrap>;
  if (error || !data) {
    return <PageWrap narrow><Alert>{error || t.errors.generic}</Alert></PageWrap>;
  }

  const statCards = [
    { label: t.summary.totalSurveys, value: data.totalSurveys },
    { label: t.summary.activeSurveys, value: data.activeSurveys },
    { label: t.summary.totalResponses, value: data.totalResponses },
    { label: t.summary.namedCount, value: data.namedCount },
    { label: t.summary.anonymousCount, value: data.anonymousCount },
  ];

  return (
    <PageWrap>
      <button className="inline-flex items-center gap-1.5 text-sm font-bold text-soft-600 hover:underline cursor-pointer mb-4" onClick={() => navigate("/dashboard")}>
        <ArrowRight size={16} className="rotate-180" /> {t.manage.back}
      </button>
      <h1 className="text-3xl font-black text-navy-900 flex items-center gap-2"><BarChart3 className="text-soft-600" />{t.summary.title}</h1>
      <p className="mt-1 text-slate-600 max-w-2xl leading-relaxed">{t.summary.sub}</p>

      <div className="mt-7 grid grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((c) => (
          <Card key={c.label} className="p-5 text-center">
            <p className="text-xs font-bold text-slate-500 leading-snug">{c.label}</p>
            <p className="mt-1 text-3xl font-black text-navy-900" dir="ltr">{c.value}</p>
          </Card>
        ))}
      </div>

      {data.belowThreshold ? (
        <Card className="mt-6 p-7 max-w-xl">
          <p className="font-semibold text-slate-600 leading-relaxed">{t.summary.belowD}</p>
          <div className="mt-4 flex justify-between text-sm font-bold text-navy-800">
            <span>{data.totalResponses} {t.report.responsesSoFar}</span>
            <span>{data.minRespondents} {t.report.needed}</span>
          </div>
          <div className="mt-2"><ProgressBar value={data.totalResponses} max={data.minRespondents} /></div>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid sm:grid-cols-2 gap-4 max-w-2xl">
            <Card className="p-5 text-center">
              <p className="text-sm font-bold text-slate-500">{t.report.meanSelf}</p>
              <p className="mt-1 text-3xl font-black text-navy-900" dir="ltr">{meanSelf.toFixed(1)}<span className="text-base text-slate-400">/5</span></p>
            </Card>
            <Card className="p-5 text-center">
              <p className="text-sm font-bold text-slate-500">{t.report.meanOthers}</p>
              <p className="mt-1 text-3xl font-black text-soft-600" dir="ltr">{meanOthers.toFixed(1)}<span className="text-base text-slate-400">/5</span></p>
            </Card>
          </div>

          {data.insights.length > 0 && (
            <Card className="mt-5 p-6">
              <h2 className="font-black text-navy-900 flex items-center gap-2"><Lightbulb size={20} className="text-amber-500" />{t.report.insightsT}</h2>
              <ul className="mt-4 space-y-3">
                {data.insights.map((ins, i) => (
                  <li key={i} className="rounded-2xl bg-soft-100 border border-soft-200 px-4 py-3 text-[15px] font-semibold text-navy-900 leading-relaxed">
                    {insightText(ins)}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="mt-5 p-6">
            <div className="grid lg:grid-cols-2 gap-8">
              <div>
                <p className="text-sm font-extrabold text-slate-600 mb-2 text-center">{t.report.chartRadar}</p>
                <div dir="ltr">
                  <ResponsiveContainer width="100%" height={330}>
                    <RadarChart data={chartData} outerRadius="72%">
                      <PolarGrid stroke="#E7DEF5" />
                      <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11, fill: "#8A6D1B", fontWeight: 700 }} />
                      <PolarRadiusAxis domain={[0, 5]} tickCount={6} tick={{ fontSize: 10, fill: "#64748b" }} />
                      <Radar name={t.report.chartSelf} dataKey="self" stroke="#6D28D9" fill="#6D28D9" fillOpacity={0.28} strokeWidth={2} />
                      <Radar name={t.report.chartOthers} dataKey="others" stroke="#C9A227" fill="#C9A227" fillOpacity={0.38} strokeWidth={2} />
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
                      <CartesianGrid strokeDasharray="3 3" stroke="#ECE3F8" horizontal={false} />
                      <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="axis" width={92} tick={{ fontSize: 11, fill: "#8A6D1B", fontWeight: 700 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="self" name={t.report.chartSelf} fill="#6D28D9" radius={[0, 6, 6, 0]} barSize={12} />
                      <Bar dataKey="others" name={t.report.chartOthers} fill="#C9A227" radius={[0, 6, 6, 0]} barSize={12} />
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
                </tr>
              </thead>
              <tbody>
                {data.comparisons.map((c) => (
                  <tr key={c.axis} className="border-b border-line/70 last:border-0">
                    <td className="py-2.5 font-bold text-navy-900">{axisLabel(c.axis)}</td>
                    <td className="py-2.5 text-center font-extrabold" dir="ltr">{c.self.toFixed(1)}</td>
                    <td className="py-2.5 text-center font-extrabold text-soft-600" dir="ltr">{c.others.toFixed(1)}</td>
                    <td className="py-2.5 text-center font-bold" dir="ltr">{c.gap > 0 ? "+" : ""}{c.gap.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      <Card className="mt-5 p-6 overflow-x-auto">
        <h2 className="font-black text-navy-900 mb-3">{t.summary.perSurveyT}</h2>
        {data.perSurvey.length === 0 ? (
          <p className="text-slate-500 font-semibold">—</p>
        ) : (
          <table className="w-full text-sm min-w-[620px]">
            <thead>
              <tr className="text-slate-500 border-b border-line">
                <th className="py-2 text-start font-extrabold">{t.summary.colSurvey}</th>
                <th className="py-2 text-center font-extrabold">{t.summary.colResponses}</th>
                <th className="py-2 text-center font-extrabold">{t.summary.namedCount}</th>
                <th className="py-2 text-center font-extrabold">{t.summary.colAvg}</th>
                <th className="py-2 text-center font-extrabold">{t.summary.colStatus}</th>
                <th className="py-2 text-center font-extrabold">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {data.perSurvey.map((s) => (
                <tr key={s.id} className="border-b border-line/70 last:border-0">
                  <td className="py-2.5 font-bold text-navy-900">{s.title || t.dashboard.untitled}</td>
                  <td className="py-2.5 text-center font-extrabold" dir="ltr">{s.responseCount}</td>
                  <td className="py-2.5 text-center font-bold" dir="ltr">{s.namedCount}</td>
                  <td className="py-2.5 text-center font-extrabold text-soft-600" dir="ltr">
                    {s.kind !== "personality" ? "—" : s.othersAvg !== null ? s.othersAvg.toFixed(1) : t.summary.awaiting}
                  </td>
                  <td className="py-2.5 text-center"><Badge tone={s.status === "active" ? "green" : "amber"}>{s.status === "active" ? t.dashboard.active : t.dashboard.closed}</Badge></td>
                  <td className="py-2.5 text-center">
                    <Button size="sm" variant="soft" onClick={() => navigate(s.kind === "personality" ? `/dashboard/surveys/${s.id}/report` : `/dashboard/surveys/${s.id}/results`)}>
                      {s.kind === "personality" ? t.common.viewReport : t.results.openBtn}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </PageWrap>
  );
}
