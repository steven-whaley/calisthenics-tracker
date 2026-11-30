import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteWarmup } from "@/lib/actions";
import { listTemplates, listWarmups } from "@/lib/data";
import { parseWarmup } from "@/lib/warmup";

export default function Warmups() {
  return (
    <AppShell>
      {async ({ userId }) => {
        const [ws, ts] = await Promise.all([listWarmups(userId), listTemplates(userId, "all")]);
        return (
          <>
            <BackLink href="/templates">Back to templates</BackLink>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">Warm-ups</h1>
              <Link href="/templates/warmups/new" className="btn">New warm-up</Link>
            </div>
            <p className="text-sm opacity-70">Save a warm-up once and pick it in any template; it shows as a checklist at the top of that workout.</p>
            {ws.length === 0 && <p className="opacity-70">No warm-ups yet.</p>}
            <div className="grid gap-4">
              {ws.map((w) => {
                const used = ts.filter((t) => t.warmupId === w.id).map((t) => t.name);
                return (
                  <div key={w.id} className="card space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-semibold">{w.name}</h2>
                      <div className="flex gap-2">
                        <Link href={`/templates/warmups/${w.id}/edit`} className="btn-ghost">Edit</Link>
                        <form action={deleteWarmup.bind(null, w.id)}>
                          <ConfirmButton className="btn-ghost text-red-600" message={used.length ? `Delete "${w.name}"? ${used.length === 1 ? "1 template uses" : `${used.length} templates use`} it and will have no warm-up.` : `Delete "${w.name}"?`}>Delete</ConfirmButton>
                        </form>
                      </div>
                    </div>
                    <ul className="list-inside list-disc text-sm">
                      {parseWarmup(w.items).map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                    <p className="text-xs opacity-70">{used.length ? `Used by: ${used.join(", ")}` : "Not used by any template"}</p>
                  </div>
                );
              })}
            </div>
          </>
        );
      }}
    </AppShell>
  );
}
