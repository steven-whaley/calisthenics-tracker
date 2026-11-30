import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { TemplateForm } from "@/components/TemplateForm";
import { saveTemplate } from "@/lib/actions";
import { getTemplate, listAvailableCatalog, listExercises, listWarmups } from "@/lib/data";
import { toPickable } from "@/lib/pickable";

export default async function EditTemplate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      {async ({ userId, user: userP }) => {
        const [user, t, exs, catalog, ws] = await Promise.all([userP, getTemplate(userId, id), listExercises(userId), listAvailableCatalog(userId), listWarmups(userId)]);
        if (!t) notFound();
        return (
          <>
            <BackLink href="/templates">Back to templates</BackLink>
            <h1 className="text-2xl font-bold">Edit {t.name}</h1>
            <TemplateForm
              action={saveTemplate.bind(null, t.id)}
              exercises={toPickable(exs)} catalog={catalog}
              name={t.name}
              warmups={ws}
              warmupId={t.warmupId}
              selectedIds={t.exercises.map((e) => e.id)}
              submitLabel="Save"
              unit={user.unit}
            />
          </>
        );
      }}
    </AppShell>
  );
}
