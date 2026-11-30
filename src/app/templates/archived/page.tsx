import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { deleteTemplate, unarchiveTemplate } from "@/lib/actions";
import { listTemplates } from "@/lib/data";

export default function ArchivedTemplates() {
  return (
    <AppShell>
      {async ({ userId }) => {
        const ts = await listTemplates(userId, "archived");
        return (
          <>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">Archived templates</h1>
              <Link href="/templates" className="btn-ghost">Back to templates</Link>
            </div>
            <p className="text-sm opacity-70">Archived templates are hidden from the dashboard and can&apos;t be started. Restore one to use it again.</p>
            {ts.length === 0 && <p className="opacity-70">No archived templates.</p>}
            <div className="grid gap-4">
              {ts.map((t) => (
                <div key={t.id} className="card flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold">{t.name}</h2>
                    <p className="text-xs opacity-70">{t.exercises.map((e) => e.name).join(", ") || "No active exercises"}</p>
                  </div>
                  <div className="flex gap-2">
                    <form action={unarchiveTemplate.bind(null, t.id)}><button className="btn">Restore</button></form>
                    <form action={deleteTemplate.bind(null, t.id)}><button className="btn-ghost text-red-600">Delete</button></form>
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      }}
    </AppShell>
  );
}
