import { useState } from "react";
import { usePersistentActiveNav } from "../../hooks/usePersistentActiveNav";
import { DashboardLayout } from "../../components/layout/DashboardLayout";
import { MonthlyRequestStatus } from "../../components/requests/MonthlyRequestStatus";
import { MyRequestsTable } from "../../components/requests/MyRequestsTable";
import { RequestForm } from "../../components/requests/RequestForm";
import { SettingsScreen } from "../../components/settings/SettingsScreen";
import { ReportsPanel } from "../../components/reports/ReportsPanel";
import type { Lang } from "../../types";

export function InstitutionDashboard({ lang, setLang, onLogout }: { lang: Lang; setLang: (l: Lang) => void; onLogout: () => void }) {
  const [activeNav, setActiveNav] = usePersistentActiveNav("INSTITUTION");
  const [requestsRefreshSignal, setRequestsRefreshSignal] = useState(0);
  const role = "INSTITUTION" as const;

  return (
    <DashboardLayout lang={lang} setLang={setLang} role={role} activeNav={activeNav}
      setActiveNav={(id) => setActiveNav(id)}
      onLogout={onLogout}>
      {activeNav === "dashboard" && (
        <MonthlyRequestStatus
          lang={lang}
          role={role}
          onNewRequest={() => setActiveNav("new")}
          onViewAll={() => setActiveNav("requests")}
        />
      )}
      {activeNav === "requests" && <MyRequestsTable lang={lang} role={role} refreshSignal={requestsRefreshSignal} />}
      {activeNav === "new" && <RequestForm lang={lang} role={role} onCancel={() => setActiveNav("requests")} 
        onSubmitted={() => {
          setRequestsRefreshSignal((s) => s + 1);
          setActiveNav("requests");
        }} />}
      {activeNav === "settings" && <SettingsScreen lang={lang} role={role} />}
      {activeNav === "reports" && <ReportsPanel lang={lang} role={role} />}
    </DashboardLayout>
  );
}
