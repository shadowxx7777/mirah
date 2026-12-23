import { useEffect, type ReactNode } from "react";
import { Shell } from "./components/Layout";
import { Button, Card, Spinner } from "./components/ui";
import { AdminPage } from "./pages/Admin";
import { ForgotPage, LoginPage, RegisterPage, ResetPage } from "./pages/AuthPages";
import { BillingPage } from "./pages/Billing";
import { CreateSurveyPage } from "./pages/CreateSurvey";
import { DashboardPage } from "./pages/Dashboard";
import { HelpPage } from "./pages/HelpPage";
import { Landing } from "./pages/Landing";
import { PrivacyPage, TermsPage } from "./pages/Legal";
import { ManageSurveyPage } from "./pages/ManageSurvey";
import { PublicSurveyPage } from "./pages/PublicSurvey";
import { ReportPage } from "./pages/ReportPage";
import { ResultsPage } from "./pages/ResultsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SummaryPage } from "./pages/SummaryPage";
import { useApp } from "./store";

function Redirect({ to }: { to: string }) {
  const { navigate } = useApp();
  useEffect(() => { navigate(to); }, [to, navigate]);
  return <Spinner />;
}

function RequireUser({ children }: { children: ReactNode }) {
  const { user, ready } = useApp();
  if (!ready) return <Spinner />;
  if (!user) return <Redirect to="/login" />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready, t, navigate } = useApp();
  if (!ready) return <Spinner />;
  if (!user) return <Redirect to="/login" />;
  if (user.role !== "admin") {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Card className="p-8 text-center">
          <h1 className="text-xl font-black text-navy-900">{t.errors.FORBIDDEN}</h1>
          <Button className="mt-4" onClick={() => navigate("/dashboard")}>{t.nav.dashboard}</Button>
        </Card>
      </div>
    );
  }
  return <>{children}</>;
}

export default function App() {
  const { route, t, navigate } = useApp();

  let page: ReactNode;
  const publicMatch = route.match(/^\/r\/([^/]+)$/);
  const reportMatch = route.match(/^\/dashboard\/surveys\/([^/]+)\/report$/);
  const resultsMatch = route.match(/^\/dashboard\/surveys\/([^/]+)\/results$/);
  const manageMatch = route.match(/^\/dashboard\/surveys\/([^/]+)$/);

  if (publicMatch) {
    page = <PublicSurveyPage token={decodeURIComponent(publicMatch[1])} />;
  } else if (route === "/") {
    page = <Landing />;
  } else if (route === "/login") {
    page = <LoginPage />;
  } else if (route === "/register") {
    page = <RegisterPage />;
  } else if (route === "/forgot-password") {
    page = <ForgotPage />;
  } else if (route === "/reset-password") {
    page = <ResetPage />;
  } else if (route === "/help") {
    page = <HelpPage />;
  } else if (route === "/privacy") {
    page = <PrivacyPage />;
  } else if (route === "/terms") {
    page = <TermsPage />;
  } else if (route === "/dashboard") {
    page = <RequireUser><DashboardPage /></RequireUser>;
  } else if (route === "/dashboard/surveys/new") {
    page = <RequireUser><CreateSurveyPage /></RequireUser>;
  } else if (route === "/dashboard/summary") {
    page = <RequireUser><SummaryPage /></RequireUser>;
  } else if (resultsMatch) {
    page = <RequireUser><ResultsPage id={resultsMatch[1]} /></RequireUser>;
  } else if (reportMatch) {
    page = <RequireUser><ReportPage id={reportMatch[1]} /></RequireUser>;
  } else if (manageMatch) {
    page = <RequireUser><ManageSurveyPage id={manageMatch[1]} /></RequireUser>;
  } else if (route === "/billing") {
    page = <RequireUser><BillingPage /></RequireUser>;
  } else if (route === "/settings") {
    page = <RequireUser><SettingsPage /></RequireUser>;
  } else if (route === "/admin") {
    page = <RequireAdmin><AdminPage /></RequireAdmin>;
  } else {
    page = (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-black text-navy-900">{t.notFound.t}</h1>
        <p className="mt-2 text-slate-600">{t.notFound.d}</p>
        <Button className="mt-6" onClick={() => navigate("/")}>{t.notFound.home}</Button>
      </div>
    );
  }

  return <Shell>{page}</Shell>;
}
