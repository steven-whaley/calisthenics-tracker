import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { TemplateForm } from "@/components/TemplateForm";
import { saveTemplate } from "@/lib/actions";
import { listAvailableCatalog, listExercises, listWarmups } from "@/lib/data";
import { toPickable } from "@/lib/pickable";

export default function NewTemplate() {
  return (
    <AppShell>
      {async ({ userId, user: userP }) => {
        const [user, exs, catalog, ws] = await Promise.all([userP, listExercises(userId), listAvailableCatalog(userId), listWarmups(userId)]);
        return (
          <>
            <BackLink href="/templates">Back to templates</BackLink>
            <h1 className="text-2xl font-bold">New template</h1>
            <TemplateForm action={saveTemplate.bind(null, null)} exercises={toPickable(exs)} catalog={catalog} warmups={ws} submitLabel="Create template" unit={user.unit} />
          </>
        );
      }}
    </AppShell>
  );
}
