import { ArrowLeft, Eye, Link2, Lock, MailCheck, Sparkles, UserRoundPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { AXES } from "@shared/axes";
import { PageWrap } from "../components/Layout";
import { Badge, Button, Card } from "../components/ui";
import { api, type PublicSettings } from "../lib/api";
import { useApp } from "../store";

export function Landing() {
  const { t, locale, navigate, user } = useApp();
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  useEffect(() => {
    api.publicSettings().then(setSettings).catch(() => setSettings(null));
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash) {
      const el = document.querySelector(hash);
      el?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  const steps = [
    { icon: UserRoundPlus, title: t.how.s1t, desc: t.how.s1d },
    { icon: Link2, title: t.how.s2t, desc: t.how.s2d },
    { icon: Lock, title: t.how.s3t, desc: t.how.s3d },
    { icon: Sparkles, title: t.how.s4t, desc: t.how.s4d },
  ];

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-navy-900 via-navy-800 to-navy-900 text-white">
        <div className="pointer-events-none absolute -top-32 -start-32 h-96 w-96 rounded-full bg-soft-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -end-24 h-[28rem] w-[28rem] rounded-full bg-soft-400/10 blur-3xl" />
        <PageWrap>
          <div className="grid md:grid-cols-2 gap-10 items-center relative">
            <div>
              <Badge tone="navy">{t.hero.eyebrow}</Badge>
              <h1 className="mt-5 text-4xl md:text-6xl font-black leading-[1.15]">
                {t.hero.title1}
                <span className="block bg-gradient-to-l from-soft-300 to-soft-500 bg-clip-text text-transparent">{t.hero.title2}</span>
              </h1>
              <p className="mt-5 text-soft-200 text-lg leading-relaxed">{t.hero.sub}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button size="lg" className="!bg-white !text-navy-900 hover:!bg-soft-100" onClick={() => navigate(user ? "/dashboard" : "/register")}>
                  {t.hero.ctaStart} <ArrowLeft size={18} className="rtl:rotate-0 ltr:rotate-180" />
                </Button>
                <Button size="lg" variant="outlineWhite" onClick={() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })}>
                  {t.hero.ctaHow}
                </Button>
              </div>
              <ul className="mt-7 space-y-2 text-sm text-soft-200 font-semibold">
                {[t.hero.point1, t.hero.point2, t.hero.point3].map((p) => (
                  <li key={p} className="flex items-center gap-2"><MailCheck size={16} className="text-soft-400 shrink-0" />{p}</li>
                ))}
              </ul>
            </div>

            {/* Mirror visual */}
            <div className="mirah-float mx-auto w-full max-w-sm">
              <div className="relative overflow-hidden rounded-[2rem] border border-white/20 bg-gradient-to-b from-white/12 to-white/5 backdrop-blur p-6 shadow-lift mirah-shine">
                <div className="flex items-center justify-between mb-5">
                  <span className="inline-flex items-center gap-2 font-extrabold"><svg width="20" height="20" viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="6" width="44" height="52" rx="10" fill="none" stroke="#EBD9A7" strokeWidth="5" /><rect x="20" y="15" width="24" height="34" rx="5" fill="#C9A227" opacity="0.55" /></svg>{t.hero.mirrorLabel}</span>
                  <Eye size={20} className="text-soft-300" />
                </div>
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                    <p className="text-xs font-bold text-soft-300 mb-1">{t.hero.cardSelf}</p>
                    <div className="flex gap-1.5" dir="ltr">
                      {[1, 2, 3, 4].map((i) => <span key={i} className="h-2.5 flex-1 rounded-full bg-soft-300" />)}
                      <span className="h-2.5 flex-1 rounded-full bg-white/20" />
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
                    <p className="text-xs font-bold text-soft-300 mb-1">{t.hero.cardOthers}</p>
                    <div className="flex gap-1.5" dir="ltr">
                      {[1, 2, 3].map((i) => <span key={i} className="h-2.5 flex-1 rounded-full bg-soft-400" />)}
                      <span className="h-2.5 flex-1 rounded-full bg-soft-500/70" />
                      <span className="h-2.5 flex-1 rounded-full bg-white/20" />
                    </div>
                  </div>
                  <div className="rounded-2xl bg-navy-950/60 border border-soft-500/30 p-4 text-center">
                    <p className="text-xs font-bold text-soft-300">{t.hero.cardGap}</p>
                    <p className="text-2xl font-black mt-1 tracking-wide" dir="ltr">SELF ⇄ OTHERS</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PageWrap>
      </section>

      {/* HOW */}
      <section id="how" className="scroll-mt-24">
        <PageWrap>
          <h2 className="text-3xl md:text-4xl font-black text-center text-navy-900">{t.how.title}</h2>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((s, i) => (
              <Card key={s.title} className="p-6 hover:shadow-lift transition group">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-100 text-navy-800 group-hover:bg-navy-800 group-hover:text-white transition">
                    <s.icon size={24} />
                  </span>
                  <span className="text-4xl font-black text-soft-200" dir="ltr">{i + 1}</span>
                </div>
                <h3 className="mt-4 font-extrabold text-navy-900 text-lg leading-snug">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </Card>
            ))}
          </div>
        </PageWrap>
      </section>

      {/* AXES */}
      <section id="axes" className="scroll-mt-24 bg-white border-y border-line">
        <PageWrap>
          <h2 className="text-3xl md:text-4xl font-black text-center text-navy-900">{t.axesSection.title}</h2>
          <p className="mt-3 text-center text-slate-600">{t.axesSection.sub}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            {AXES.map((a) => (
              <span key={a.key} className="rounded-full border border-soft-200 bg-soft-100 px-4 py-2 text-sm font-bold text-navy-800">
                {locale === "ar" ? a.ar : a.en}
              </span>
            ))}
          </div>
        </PageWrap>
      </section>

      {/* PRIVACY */}
      <section>
        <PageWrap>
          <h2 className="text-3xl md:text-4xl font-black text-center text-navy-900">{t.privacySection.title}</h2>
          <div className="mt-10 grid md:grid-cols-3 gap-5">
            {[
              { t: t.privacySection.b1t, d: t.privacySection.b1d },
              { t: t.privacySection.b2t, d: t.privacySection.b2d },
              { t: t.privacySection.b3t, d: t.privacySection.b3d },
            ].map((b) => (
              <Card key={b.t} className="p-6">
                <Lock className="text-soft-600 mb-3" size={26} />
                <h3 className="font-extrabold text-navy-900">{b.t}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{b.d}</p>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-center text-sm font-semibold text-slate-500 max-w-2xl mx-auto leading-relaxed">{t.privacySection.disclaimer}</p>
        </PageWrap>
      </section>

      {/* PLANS */}
      <section id="plans" className="scroll-mt-24 bg-white border-y border-line">
        <PageWrap>
          <h2 className="text-3xl md:text-4xl font-black text-center text-navy-900">{t.plans.title}</h2>
          <div className="mt-10 grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            <Card className="p-7">
              <h3 className="text-xl font-black text-navy-900">{t.plans.freeT}</h3>
              <p className="mt-4 text-4xl font-black text-navy-900" dir="ltr">{settings?.freeSurveyLimit ?? 10} <span className="text-base font-bold text-slate-500">{t.plans.surveys}</span></p>
              <p className="text-sm font-extrabold text-soft-600">{t.plans.windowText.replace("{days}", String(settings?.freeWindowDays ?? 15))}</p>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{t.plans.freeD}</p>
              <Button className="mt-6 w-full" onClick={() => navigate(user ? "/dashboard/surveys/new" : "/register")}>{t.plans.ctaFree}</Button>
            </Card>
            <Card className="p-7 !bg-navy-900 !border-navy-900 text-white relative overflow-hidden">
              <span className="absolute top-4 end-4"><Badge tone="soft">Sham Cash</Badge></span>
              <h3 className="text-xl font-black">{t.plans.paidT}</h3>
              <p className="mt-4 text-4xl font-black" dir="ltr">
                {settings ? settings.premiumPriceSyp.toLocaleString("en-US") : "100"}
                <span className="text-base font-bold text-soft-300"> {locale === "ar" ? "ل.س" : "SYP"} · +{settings?.premiumGrantSurveys ?? 10} {t.plans.surveys}</span>
              </p>
              <p className="mt-3 text-sm text-soft-200 leading-relaxed">{t.plans.paidD}</p>
              <Button variant="soft" className="mt-6 w-full" onClick={() => navigate(user ? "/billing" : "/register")}>{t.plans.ctaPaid}</Button>
              <p className="mt-3 text-xs text-soft-300">{t.plans.afterLogin}</p>
            </Card>
          </div>
        </PageWrap>
      </section>

      {/* CTA */}
      <section>
        <PageWrap narrow>
          <Card className="p-8 md:p-10 text-center !bg-gradient-to-b !from-navy-800 !to-navy-900 text-white border-0">
            <h2 className="text-2xl md:text-3xl font-black">{t.cta.title}</h2>
            <p className="mt-3 text-soft-200">{t.cta.sub}</p>
            <Button size="lg" className="mt-6 !bg-white !text-navy-900 hover:!bg-soft-100" onClick={() => navigate(user ? "/dashboard" : "/register")}>
              {t.hero.ctaStart}
            </Button>
          </Card>
        </PageWrap>
      </section>
    </div>
  );
}
