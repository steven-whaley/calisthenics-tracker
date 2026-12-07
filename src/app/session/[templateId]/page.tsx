import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { WorkoutForm } from "@/components/WorkoutForm";
import { completeSession } from "@/lib/actions";
import { getLastWorkouts, getTemplate, getWorkoutDraft, listExercises } from "@/lib/data";
import { draftKeyFor } from "@/lib/draftKey";
import { toSessionExercise } from "@/lib/session";

export default function SessionPage({ params }: { params: Promise<{ templateId: string }> }) {
  return (
    <AppShell>
      {async ({ userId, user: userP }) => {
        const { templateId } = await params;
        const [user, t, allExercises] = await Promise.all([userP, getTemplate(userId, templateId), listExercises(userId)]);
        if (!t || t.archived) notFound();
        const previous = await getLastWorkouts(userId, [...new Set([...t.exercises, ...allExercises].map((e) => e.id))]);
        // Exercises the user can add on the fly (not already in this workout).
        const inTemplate = new Set(t.exercises.map((e) => e.id));
        const addable = allExercises.filter((e) => !inTemplate.has(e.id)).map((e) => toSessionExercise(e, user.rounding, user.unit, previous.get(e.id)));
        const sessionExercises = t.exercises.map((e) => toSessionExercise(e, user.rounding, user.unit, previous.get(e.id)));
        const initialDraft = sessionExercises.length ? await getWorkoutDraft(userId, draftKeyFor(sessionExercises)) : null;
        return (
          <>
            <div>
              <h1 className="text-2xl font-bold">{t.name}</h1>
              <p className="text-sm opacity-70">
                Today&apos;s lifts at their current place in each cycle. Untick any you&apos;re skipping — they stay where they are.
              </p>
            </div>
            {t.exercises.length === 0 ? (
              <p>This template has no active exercises.</p>
            ) : (
              <WorkoutForm
                action={completeSession.bind(null, t.id)}
                exercises={sessionExercises}
                unit={user.unit}
                initialDraft={initialDraft}
                templateName={t.name}
                warmup={t.warmup}
                addable={addable}
              />
            )}
          </>
        );
      }}
    </AppShell>
  );
}
