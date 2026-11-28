import { Card } from "@/components/ui/card";

type WorkspaceSection = {
  id: string;
  title: string;
  description: string;
};

export function StaffWorkspace({
  title,
  description,
  availability,
  sections,
}: {
  title: string;
  description: string;
  availability: string;
  sections: WorkspaceSection[];
}) {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <p className="max-w-2xl text-muted-foreground">{description}</p>
      </div>
      <p className="rounded-lg bg-secondary px-4 py-3 text-sm text-secondary-foreground">{availability}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map(({ id, title: sectionTitle, description: sectionDescription }) => (
          <Card key={id} aria-labelledby={id} className="space-y-2">
            <h2 id={id} className="text-lg font-semibold">{sectionTitle}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{sectionDescription}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
