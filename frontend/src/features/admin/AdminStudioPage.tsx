import { useState } from "react";
import { CheckSquare, Database, Globe, ScrollText, Users } from "lucide-react";
import { Tabs, type TabItem } from "../../components/ui";
import { AuditLogsTab } from "./AuditLogsTab";
import { EntityCrudTab } from "./EntityCrudTab";
import { GeoJsonStudioTab } from "./GeoJsonStudioTab";
import { QuestionReviewTab } from "./QuestionReviewTab";
import { UsersTab } from "./UsersTab";

export function AdminStudioPage() {
  const [activeTab, setActiveTab] = useState<string>("review");

  const tabItems: TabItem[] = [
    {
      id: "review",
      label: "Soru Onay Kuyruğu",
      icon: <CheckSquare className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: "geojson",
      label: "GeoJSON Sınır Stüdyosu",
      icon: <Globe className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: "entities",
      label: "Varlık Yönetimi",
      icon: <Database className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: "users",
      label: "Kullanıcılar",
      icon: <Users className="h-4 w-4" strokeWidth={1.5} />,
    },
    {
      id: "audit",
      label: "Denetim Günlüğü",
      icon: <ScrollText className="h-4 w-4" strokeWidth={1.5} />,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="border-b border-hairline pb-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-crimson">
          Yönetici Stüdyosu
        </p>
        <h1 className="font-serif text-3xl font-semibold text-ink-primary">
          İçerik Moderasyonu, GIS ve Denetim Merkezi
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Öğretmen sorularını onaylayın, GeoJSON sınırlarını PostGIS ile doğrulayıp içe aktarın ve sistem denetim kayıtlarını izleyin.
        </p>
      </header>

      <Tabs
        items={tabItems}
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Yönetici stüdyosu sekmeleri"
        className="flex flex-wrap"
      />

      {activeTab === "review" ? <QuestionReviewTab /> : null}
      {activeTab === "geojson" ? <GeoJsonStudioTab /> : null}
      {activeTab === "entities" ? <EntityCrudTab /> : null}
      {activeTab === "users" ? <UsersTab /> : null}
      {activeTab === "audit" ? <AuditLogsTab /> : null}
    </div>
  );
}

export default AdminStudioPage;
