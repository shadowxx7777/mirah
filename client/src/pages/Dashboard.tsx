import { BarChart3, Copy, ExternalLink, Link2, PieChart, Plus, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { PageWrap } from "../components/Layout";
import { Badge, Button, Card, ProgressBar, Spinner } from "../components/ui";
import { api, type Quota, type Survey } from "../lib/api";
import { useApp } from "../store";

export function DashboardPage() {
  const { t, navigate, user, locale } = useApp();
  const [quota, setQuota] = useState<Quota | null>(null);
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    Promise.all([api.quota(), api.listSurveys()])
      .then(([q, s]) => { setQuota(q); setSurveys(s.surveys); })
      .catch(() => { /* leave empty */ })
      .finally(() => setLoading(false));
  }, []);

  async function copyLink(s: Survey) {
    const url = `${window.location.origin}/r/${s.token}`;
    try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
    setCopiedId(s.id);
    setTimeout(() => setCopiedId(""), 2000);
  }

  if (loading) return <PageWrap><Spinner label={t.common.loading} /></PageWrap>;

  return (
    <PageWrap>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-navy-900">{t.dashboard.title}</h1>
          <p className="mt-1 text-slate-600">{user ? `${t.dashboard.sub} — ${user.displayName}` : t.dashboard.sub}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="soft" size="lg" onClick={() => navigate("/dashboard/summary")}><PieChart size={18} />{t.summary.openDashboard}</Button>
          <Button size="lg" onClick={() => navigate("/dashboard/surveys/new")}><Plus size={18} />{t.dashboard.createT}</Button>
        </div>
      </div>

      {quota && (
        <Card className="mt-7 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-extrabold text-navy-900 flex items-center gap-2"><Wallet size={20} className="text-soft-600" />{t.dashboard.quotaTitle}</h2>
            <Button variant="soft" size="sm" onClick={() => navigate("/billing")}>{t.dashboard.buyMore}</Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm font-bold text-navy-800">
            <span>{t.dashboard.remaining}: <b dir="ltr">{quota.remaining}</b></span>
            <span>{t.dashboard.windowFree}: <b dir="ltr">{quota.freeUsedInWindow}/{quota.freeLimit}</b> ({t.dashboard.perWindow.replace("{days}", String(quota.freeWindowDays))})</span>
            <span>{t.dashboard.paidBalanceTxt}: <b dir="ltr">{quota.paidBalance}</b></span>
            <span>{t.dashboard.windowReset}: <b>{new Date(quota.windowEnd).toLocaleDateString(locale === "ar" ? "ar" : "en-US")}</b></span>
          </div>
          <div className="mt-4"><ProgressBar value={quota.freeUsedInWindow} max={quota.freeLimit || 1} /></div>
        </Card>
      )}

      <h2 className="mt-10 text-xl font-black text-navy-900">{t.dashboard.mySurveys}</h2>
      {surveys.length === 0 ? (
        <Card className="mt-4 p-8 text-center">
          <p className="text-slate-600 font-semibold">{t.dashboard.empty}</p>
          <Button className="mt-4" onClick={() => navigate("/dashboard/surveys/new")}><Plus size={17} />{t.dashboard.createT}</Button>
        </Card>
      ) : (
        <div className="mt-4 grid gap-4">
          {surveys.map((s) => (
            <Card key={s.id} className="p-5 flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-navy-900 truncate">{s.title || t.dashboard.untitled}</h3>
                  <Badge tone={s.status === "active" ? "green" : "amber"}>{s.status === "active" ? t.dashboard.active : t.dashboard.closed}</Badge>
                  <Badge tone="soft">{t.kinds[s.kind as keyof typeof t.kinds] ?? s.kind}</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-500 flex items-center gap-1.5">
                  <Link2 size={14} className="shrink-0" />
                  <span className="truncate" dir="ltr">/r/{s.token}</span>
                  <span className="mx-1">·</span> {s.responseCount} {t.dashboard.responses}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="soft" size="sm" onClick={() => void copyLink(s)}><Copy size={15} />{copiedId === s.id ? t.common.copied : t.common.copy}</Button>
                <Button variant="soft" size="sm" onClick={() => window.open(`/r/${s.token}`, "_blank")}><ExternalLink size={15} />{t.common.open}</Button>
                <Button size="sm" onClick={() => navigate(s.kind === "personality" ? `/dashboard/surveys/${s.id}/report` : `/dashboard/surveys/${s.id}/results`)}><BarChart3 size={15} />{s.kind === "personality" ? t.common.viewReport : t.results.openBtn}</Button>
                <Button variant="outlineWhite" className="!border-line !text-navy-800 hover:!bg-soft-100" size="sm" onClick={() => navigate(`/dashboard/surveys/${s.id}`)}>{t.common.manage}</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </PageWrap>
  );
}
