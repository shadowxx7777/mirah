import { PageWrap } from "../components/Layout";
import { Button, Card } from "../components/ui";
import { useApp } from "../store";

function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const { t, navigate } = useApp();
  const isPrivacy = kind === "privacy";
  const title = isPrivacy ? t.legal.privacyT : t.legal.termsT;
  const body = isPrivacy ? t.legal.privacyBody : t.legal.termsBody;
  return (
    <PageWrap narrow>
      <h1 className="text-3xl font-black text-navy-900">{title}</h1>
      <Card className="mt-6 p-6 md:p-8 space-y-4">
        {body.map((p, i) => (
          <p key={i} className="text-[15px] leading-loose text-slate-700">{p}</p>
        ))}
      </Card>
      <Button variant="soft" className="mt-5" onClick={() => navigate("/")}>{t.legal.backHome}</Button>
    </PageWrap>
  );
}

export function PrivacyPage() { return <LegalPage kind="privacy" />; }
export function TermsPage() { return <LegalPage kind="terms" />; }
