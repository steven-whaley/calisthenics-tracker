import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { CycleProgress } from "@/components/CycleProgress";
import { archiveTemplate, deleteTemplate } from "@/lib/actions";
import { listTemplates } from "@/lib/data";

export default function Templates() {
  return (
    <AppShell>
      {async ({ userId }) => {
        const ts = await listTemplates(userId);
        return (
          <>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">Workout templates</h1>
              <Link href="/templates/new" className="btn">New template</Link>
            </div>
            <p className="flex gap-4 text-sm">
              <Link href="/templates/warmups" className="underline">Warm-ups</Link>
              <Link href="/templates/archived" className="underline">Archived templates</Link>
            </p>
            {ts.length === 0 && <p className="opacity-70">Group exercises into a template (e.g. &quot;Push day&quot;) to start a whole workout in one tap.</p>}
            <div className="grid gap-4">
              {ts.map((t) => (
                <div key={t.id} className="card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold">{t.name}</h2>
                    <div className="flex gap-2">
                      <Link href={`/session/${t.id}`} className="btn">Start</Link>
                      <Link href={`/templates/${t.id}/edit`} className="btn-ghost">Edit</Link>
                      <form action={archiveTemplate.bind(null, t.id)}><button className="btn-ghost">Archive</button></form>
                      <form action={deleteTemplate.bind(null, t.id)}><button className="btn-ghost text-red-600">Delete</button></form>
                    </div>
                  </div>
                  {t.warmupName && <p className="text-xs opacity-70">Warm-up: {t.warmupName}</p>}
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {t.exercises.map((e) => (
                      <li key={e.id} className="space-y-1">
                        <span className="text-sm font-medium">{e.name}</span>
                        {e.progression === "reps" ? (
                          <p className="text-xs opacity-70">Bodyweight · {e.setCount ?? 3} sets</p>
                        ) : (
                          <CycleProgress cycle={e.currentCycle} week={e.currentWeek} cyclesPerBlock={e.cyclesPerBlock} blockNumber={e.blockNumber} sessionsPerWeek={e.sessionsPerWeek} sessionsDone={e.weekSessionsDone} />
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        );
      }}
    </AppShell>
  );
}
