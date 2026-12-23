import { Instagram, LifeBuoy, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { PageWrap } from "../components/Layout";
import { Button, Card } from "../components/ui";
import { api } from "../lib/api";
import { useApp } from "../store";

const OWNER_INSTAGRAM = "shadow.____.7";

export function HelpPage() {
  const { t } = useApp();
  const [supportEmail, setSupportEmail] = useState("");

  useEffect(() => {
    api.publicSettings().then((s) => setSupportEmail(s.supportEmail ?? "")).catch(() => {});
  }, []);

  const faqs = [
    { q: t.help.faq1q, a: t.help.faq1a },
    { q: t.help.faq2q, a: t.help.faq2a },
    { q: t.help.faq3q, a: t.help.faq3a },
    { q: t.help.faq4q, a: t.help.faq4a },
    { q: t.help.faq5q, a: t.help.faq5a },
    { q: t.help.faq6q, a: t.help.faq6a },
  ];

  return (
    <PageWrap>
      <h1 className="text-3xl font-black text-navy-900 flex items-center gap-2">
        <LifeBuoy className="text-soft-600" size={30} />{t.help.title}
      </h1>
      <p className="mt-2 text-slate-600 max-w-2xl leading-relaxed">{t.help.sub}</p>

      <Card className="mt-7 p-6 md:p-8 border-2 !border-soft-300 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <span
            className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl text-white shadow-lift"
            style={{ background: "linear-gradient(45deg,#FEDA75,#FA7E1E,#D62976,#962FBF,#4F5BD5)" }}
          >
            <Instagram size={32} />
          </span>
          <div className="flex-1 text-center sm:text-start">
            <h2 className="text-xl font-black text-navy-900">{t.help.contactT}</h2>
            <p className="mt-1 text-slate-600 leading-relaxed">{t.help.contactD}</p>
            <p className="mt-2 text-lg font-black text-navy-900" dir="ltr">@{OWNER_INSTAGRAM}</p>
          </div>
          <a
            href={`https://www.instagram.com/${OWNER_INSTAGRAM}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0"
          >
            <Button variant="gold" size="lg">
              <Instagram size={19} /> {t.help.visitInsta}
            </Button>
          </a>
        </div>
        {supportEmail && (
          <div className="mt-5 pt-5 border-t border-line text-center sm:text-start">
            <a href={`mailto:${supportEmail}`} className="inline-flex items-center gap-2 font-extrabold text-soft-600 hover:underline" dir="ltr">
              <Mail size={17} /> {supportEmail}
            </a>
            <span className="ms-2 text-sm font-bold text-slate-500">— {t.help.emailUs}</span>
          </div>
        )}
      </Card>

      <div className="mt-8 grid md:grid-cols-2 gap-4">
        {faqs.map((f) => (
          <Card key={f.q} className="p-5">
            <h3 className="font-extrabold text-navy-900 leading-relaxed">{f.q}</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.a}</p>
          </Card>
        ))}
      </div>
    </PageWrap>
  );
}
