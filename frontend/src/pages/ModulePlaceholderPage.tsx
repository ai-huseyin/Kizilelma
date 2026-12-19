import { Compass } from "lucide-react";
import { Badge, EmptyState } from "../components/ui";

export interface ModulePlaceholderPageProps {
  sectionLabel: string;
  title: string;
  description: string;
}

export function ModulePlaceholderPage({
  sectionLabel,
  title,
  description,
}: ModulePlaceholderPageProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Badge variant="brass">{sectionLabel}</Badge>
      </div>
      <EmptyState
        icon={<Compass className="h-5 w-5" strokeWidth={1.5} />}
        title={title}
        description={description}
      />
    </div>
  );
}

export default ModulePlaceholderPage;
