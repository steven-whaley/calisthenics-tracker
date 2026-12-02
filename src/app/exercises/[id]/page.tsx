import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { BackLink } from "@/components/BackLink";
import { archiveExercise, askCoachForNext, moveToNextProgression, resetProgression, updateBodyweightTargets, updateWeightedTargets } from "@/lib/actions";
import {
  DEFAULT_DURATION_SECONDS,
  DEFAULT_DURATION_SETS,
  DEFAULT_STRAIGHT_REPS,
  DEFAULT_STRAIGHT_SETS,
  PROGRESSION_LABELS,
  effectiveRounding,
  isStraightLike,
  MAX_SESSIONS_PER_WEEK,
  isWeightless,
  mainSets,
  usesSessionsPerWeek,
  projectBlock,
  schemeConfigOf,
  type ProgressionType,
  type WeekNumber,
} from "@/lib/531";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ExerciseVideos } from "@/components/ExerciseVideos";
import { getExercise, getHistory, listVideos } from "@/lib/data";
import { fmt, fmtSeconds } from "@/lib/format";

function NextProgression({ ex, coach }: { ex: { id: string; nextProgression: string | null }; coach?: string }) {
  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">Next progression</h2>
      {ex.nextProgression ? (
        <>
          <p className="text-lg">{ex.nextProgression}</p>
          <div className="flex flex-wrap gap-2">
            <form action={moveToNextProgression.bind(null, ex.id)}>
              <button className="btn">I&apos;m ready: move on to {ex.nextProgression}</button>
            </form>
            <form action={askCoachForNext.bind(null, ex.id)}>
              <button className="btn-ghost">Ask coach again</button>
            </form>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm opacity-70">No next progression set yet.</p>
          <form action={askCoachForNext.bind(null, ex.id)}>
            <button className="btn">Ask coach to suggest one</button>
          </form>
        </>
      )}
      {coach === "error" && <p className="text-xs text-red-600">The coach is unavailable right now. You can set one manually via Edit.</p>}
      {coach === "none" && <p className="text-xs opacity-70">The coach had no suggestion. This may be the hardest variation.</p>}
    </section>
  );
}

export default function ExercisePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ coach?: string; moved?: string; saved?: string; reset?: string }>;
}) {
  return (
    <AppShell>
      {async ({ userId, user: userP }) => {
        const { id } = await params;
        const sp = await searchParams;
        const [user, ex, videos] = await Promise.all([userP, getExercise(userId, id), listVideos(userId, id)]);
        if (!ex || ex.archived) notFound();

        if (ex.progression === "reps") {
          const history = (await getHistory(userId, ex.id, 8)).reverse();
          return (
            <>
              <BackLink href="/exercises">Back to exercises</BackLink>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold">{ex.name}</h1>
                <div className="flex gap-2">
                  <Link href={`/workout/${ex.id}`} className="btn">Start workout</Link>
                  <Link href={`/exercises/${ex.id}/edit`} className="btn-ghost">Edit</Link>
                </div>
              </div>
              <p className="text-sm opacity-70">Bodyweight only · no set schedule, you decide when to progress</p>
              <form action={updateBodyweightTargets.bind(null, ex.id)} className="card space-y-3">
                <h2 className="font-semibold">Targets</h2>
                <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                  <div>
                    <label className="label" htmlFor="setCount">Target sets</label>
                    <input id="setCount" name="setCount" type="number" inputMode="numeric" min="1" max="10" required defaultValue={ex.setCount ?? 3} className="input" />
                  </div>
                  <div>
                    <label className="label" htmlFor="repTarget">Target reps per set</label>
                    <input id="repTarget" name="repTarget" type="number" inputMode="numeric" min="1" max="30" placeholder="Optional" defaultValue={ex.repTarget ?? ""} className="input" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button className="btn">Save targets</button>
                  {sp.saved && <span className="text-sm text-green-600">Saved.</span>}
                </div>
              </form>
              {sp.moved && <p className="text-sm text-green-600">Moved on. Your previous variation is archived with its history.</p>}
              <NextProgression ex={ex} coach={sp.coach} />
              {history.length > 0 && (
                <section className="card space-y-1">
                  <h2 className="font-semibold">Recent sessions</h2>
                  {history.map((w) => (
                    <p key={w.id} className="font-mono text-sm">
                      {w.completedAt.toLocaleDateString("en-US")} — {w.sets.map((s) => s.actualReps ?? "–").join(" / ")}
                    </p>
                  ))}
                </section>
              )}
              <ExerciseVideos exerciseId={ex.id} exerciseName={ex.name} videos={videos} />
              <form action={archiveExercise.bind(null, ex.id)}>
                <ConfirmButton className="btn-ghost text-red-600" message={`Archive ${ex.name}? It will disappear from your lists but its history is kept, and you can restore it later from the Exercises page.`}>Archive exercise</ConfirmButton>
              </form>
            </>
          );
        }

        // Project from the TM at the start of the current block so progress is visible in context.
        const blockStartTm =
          ex.currentWeek === 4
            ? ex.trainingMax - ex.cyclesPerBlock * ex.increment
            : ex.trainingMax - (ex.currentCycle - 1) * ex.increment;
        const rounding = effectiveRounding(user.rounding, ex.increment);
        const straight = isStraightLike(ex.progression);
        const timed = ex.progression === "duration";
        // Bodyweight straight sets: no weight, just reps.
        const weightless = isWeightless(ex);
        const noWeightInputs = timed || weightless;
        const setText = (weight: number, n: number) => (timed ? `${weight > 0 ? `${fmt(weight)}${user.unit} · ` : ""}${fmtSeconds(n)}` : weightless ? `${n} reps` : `${fmt(weight)}×${n}`);
        // Straight-set weights depend on performance, so there is no fixed plan to project.
        const plan = straight
          ? []
          : projectBlock(blockStartTm, ex.increment, ex.cyclesPerBlock, rounding, schemeConfigOf(ex));
        const maxSets = Math.max(0, ...plan.flatMap((c) => c.weeks.map((w) => w.sets.length)));
        const weekSets = (w: 1 | 4) => mainSets(ex.trainingMax, w, rounding, schemeConfigOf(ex));
        return (
          <>
            <BackLink href="/exercises">Back to exercises</BackLink>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-2xl font-bold">{ex.name}</h1>
              <div className="flex gap-2">
                <Link href={`/workout/${ex.id}`} className="btn">Start workout</Link>
                <Link href={`/exercises/${ex.id}/edit`} className="btn-ghost">Edit</Link>
              </div>
            </div>
            <p className="text-sm opacity-70">
              {PROGRESSION_LABELS[ex.progression as ProgressionType]}
              {straight ? (timed ? ` (${ex.setCount ?? DEFAULT_DURATION_SETS}×${fmtSeconds(ex.repTarget ?? DEFAULT_DURATION_SECONDS)})` : ` (${ex.setCount ?? DEFAULT_STRAIGHT_SETS}×${ex.repTarget ?? DEFAULT_STRAIGHT_REPS})`) : ""} · Block {ex.blockNumber}: {ex.cyclesPerBlock} cycle{ex.cyclesPerBlock > 1 ? "s" : ""} then deload · {weightless ? "bodyweight" : `+${fmt(ex.increment)} ${user.unit} per ${straight ? "successful week" : "cycle"}`} ·
              you are at {ex.currentWeek === 4 ? "deload" : `cycle ${ex.currentCycle}, week ${ex.currentWeek}`}{ex.sessionsPerWeek > 1 ? ` (session ${Math.min(ex.weekSessionsDone + 1, ex.sessionsPerWeek)} of ${ex.sessionsPerWeek} this week)` : ""}
            </p>
            <form action={updateWeightedTargets.bind(null, ex.id)} className="card space-y-3">
              <h2 className="font-semibold">Targets</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="trainingMax">{noWeightInputs ? "Weight (0 = none)" : straight ? "Working weight" : "Training max"} ({user.unit})</label>
                  <input id="trainingMax" name="trainingMax" type="number" inputMode="decimal" step="any" min={noWeightInputs ? "0" : "1"} required defaultValue={ex.trainingMax} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="increment">Increase per {straight ? "successful week" : "cycle"} ({user.unit})</label>
                  <input id="increment" name="increment" type="number" inputMode="decimal" step="any" min={noWeightInputs ? "0" : "0.5"} required defaultValue={ex.increment} className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="cyclesPerBlock">Cycles before deload</label>
                  <input id="cyclesPerBlock" name="cyclesPerBlock" type="number" inputMode="numeric" min="1" max="12" required defaultValue={ex.cyclesPerBlock} className="input" />
                </div>
                {usesSessionsPerWeek(ex.progression) && (
                  <div>
                    <label className="label" htmlFor="sessionsPerWeek">Times per week</label>
                    <input id="sessionsPerWeek" name="sessionsPerWeek" type="number" inputMode="numeric" min="1" max={MAX_SESSIONS_PER_WEEK} required defaultValue={ex.sessionsPerWeek} className="input" />
                  </div>
                )}
                {straight && (
                  <>
                    <div>
                      <label className="label" htmlFor="setCount">Target sets</label>
                      <input id="setCount" name="setCount" type="number" inputMode="numeric" min="1" max="10" defaultValue={ex.setCount ?? (timed ? DEFAULT_DURATION_SETS : DEFAULT_STRAIGHT_SETS)} className="input" />
                    </div>
                    <div>
                      <label className="label" htmlFor="repTarget">{timed ? "Target seconds per set" : "Target reps per set"}</label>
                      <input id="repTarget" name="repTarget" type="number" inputMode="numeric" min="1" max={timed ? "3600" : "30"} defaultValue={ex.repTarget ?? (timed ? DEFAULT_DURATION_SECONDS : DEFAULT_STRAIGHT_REPS)} className="input" />
                    </div>
                    {noWeightInputs && (
                      <div>
                        <label className="label" htmlFor="durationIncrement">{timed ? "Seconds" : "Reps"} added per successful week</label>
                        <input id="durationIncrement" name="durationIncrement" type="number" inputMode="numeric" min="0" max={timed ? "600" : "10"} placeholder="Optional" defaultValue={ex.durationIncrement ?? ""} className="input" />
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button className="btn">Save targets</button>
                {sp.saved && <span className="text-sm text-green-600">Saved.</span>}
              </div>
            </form>
            {straight && (
              <section className="card space-y-2">
                <h2 className="font-semibold">{noWeightInputs ? (ex.trainingMax > 0 ? `Weight ${fmt(ex.trainingMax)} ${user.unit}` : "Bodyweight") : `Working weight ${fmt(ex.trainingMax)} ${user.unit}`}</h2>
                <p className="text-sm">
                  This week: <span className="font-mono">{weekSets(1).map((s) => setText(s.weight, s.reps)).join("  ")}</span>
                </p>
                <p className="text-sm opacity-80">
                  After each week, {timed ? "the weight and/or target time go up" : weightless ? "the target reps go up (if you set an increase)" : `the weight goes up ${fmt(ex.increment)} ${user.unit}`} only if you hit the target {timed ? "time" : "reps"} {weightless ? "" : "(at the target weight) "}
                  on at least half of your sets. Otherwise it stays put. Deload week:{" "}
                  <span className="font-mono">{weekSets(4).map((s) => setText(s.weight, s.reps)).join("  ")}</span>.
                </p>
              </section>
            )}
            {plan.map((c) => (
              <section key={String(c.cycle)} className="card overflow-x-auto">
                <h2 className="mb-2 font-semibold">
                  {c.cycle === "deload" ? "Deload" : `Cycle ${c.cycle}`} — TM {fmt(c.trainingMax)} {user.unit}
                </h2>
                <ul className="space-y-2 sm:hidden">
                  {c.weeks.map((w) => {
                    const current =
                      w.week === ex.currentWeek && (c.cycle === "deload" ? ex.currentWeek === 4 : c.cycle === ex.currentCycle);
                    return (
                      <li key={w.week} className={`rounded-lg p-2 ${current ? "bg-orange-500/10" : ""}`}>
                        <p className="text-sm font-medium">Week {w.week} · {w.name}{current ? " (you are here)" : ""}</p>
                        <p className="font-mono text-sm">
                          {w.sets.map((s) => `${fmt(s.weight)}×${s.reps}${s.amrap ? "+" : ""}`).join("   ")}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <table className="hidden w-full sm:table">
                  <thead>
                    <tr><th className="th">Week</th>{Array.from({ length: maxSets }, (_, i) => <th key={i} className="th">Set {i + 1}</th>)}</tr>
                  </thead>
                  <tbody>
                    {c.weeks.map((w) => {
                      const current =
                        w.week === ex.currentWeek && (c.cycle === "deload" ? ex.currentWeek === 4 : c.cycle === ex.currentCycle);
                      return (
                        <tr key={w.week} className={current ? "bg-orange-500/10" : ""}>
                          <td className="td">{w.week as WeekNumber} · {w.name}</td>
                          {w.sets.map((s) => (
                            <td key={s.setNumber} className="td font-mono">
                              {fmt(s.weight)}×{s.reps}{s.amrap ? "+" : ""} <span className="opacity-50">({Math.round(s.pct * 100)}%)</span>
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            ))}
            {ex.category === "bodyweight" && sp.moved && <p className="text-sm text-green-600">Moved on. Your previous variation is archived with its history.</p>}
            {ex.category === "bodyweight" && <NextProgression ex={ex} coach={sp.coach} />}
            <ExerciseVideos exerciseId={ex.id} exerciseName={ex.name} videos={videos} />
            <section className="card space-y-2">
              <h2 className="font-semibold">Reset progression</h2>
              <p className="text-sm opacity-80">
                Go back to the beginning: block 1, cycle 1, week 1 at your starting {noWeightInputs ? "weight" : "training max"}
                {ex.startingTm > 0 ? ` (${fmt(ex.startingTm)} ${user.unit})` : ""}. Your workout history is kept.
              </p>
              <form action={resetProgression.bind(null, ex.id)} className="flex items-center gap-3">
                <ConfirmButton
                  className="btn-ghost"
                  message={`Reset ${ex.name} to the beginning? Block, cycle and week go back to the start${ex.startingTm > 0 ? ` and the weight to ${fmt(ex.startingTm)} ${user.unit}` : ""}. Past workouts are kept.`}
                >
                  Reset progression
                </ConfirmButton>
                {sp.reset && <span className="text-sm text-green-600">Progression reset.</span>}
              </form>
            </section>
            <form action={archiveExercise.bind(null, ex.id)}>
              <ConfirmButton className="btn-ghost text-red-600" message={`Archive ${ex.name}? It will disappear from your lists but its history is kept, and you can restore it later from the Exercises page.`}>Archive exercise</ConfirmButton>
              <span className="ml-2 text-xs opacity-60">History is kept; it just disappears from your lists.</span>
            </form>
          </>
        );
      }}
    </AppShell>
  );
}
