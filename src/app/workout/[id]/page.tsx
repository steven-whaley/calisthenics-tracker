import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { WorkoutForm } from "@/components/WorkoutForm";
import { completeSession } from "@/lib/actions";
import { getExercise, getLastWorkouts, getWorkoutDraft } from "@/lib/data";
import { draftKeyFor } from "@/lib/draftKey";
import { toSessionExercise } from "@/lib/session";

export default function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AppShell>
      {async ({ userId, user: userP }) => {
        const { id } = await params;
        const [user, ex, previous] = await Promise.all([userP, getExercise(userId, id), getLastWorkouts(userId, [id])]);
        if (!ex || ex.archived) notFound();
        const sessionExercises = [toSessionExercise(ex, user.rounding, user.unit, previous.get(ex.id))];
        const initialDraft = await getWorkoutDraft(userId, draftKeyFor(sessionExercises));
        return (
          <>
            <h1 className="text-2xl font-bold">{ex.name}</h1>
            <WorkoutForm action={completeSession.bind(null, null)} exercises={sessionExercises} unit={user.unit} initialDraft={initialDraft} />
          </>
        );
      }}
    </AppShell>
  );
}
