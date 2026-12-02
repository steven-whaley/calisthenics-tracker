/**
 * Hard-coded progressions for common calisthenics skills, easiest first. Names found here get their next step
 * without a model call. Each step is its display name followed by other spellings that should match it.
 */
export const PROGRESSION_LADDERS: { skill: string; steps: string[][] }[] = [
  {
    skill: "HSPU",
    steps: [
      ["Pike Push-up", "Pike HSPU"],
      ["Elevated Pike Push-up", "Elevated Pike HSPU"],
      ["Wall HSPU Negative"],
      ["Wall HSPU"],
      ["Deficit Wall HSPU", "Deficit HSPU"],
      ["Freestanding HSPU", "Free Standing HSPU"],
    ],
  },
  {
    skill: "Planche",
    steps: [
      ["Planche Lean"],
      ["Frog Stand"],
      ["Tuck Planche"],
      ["Advanced Tuck Planche", "Adv Tuck Planche"],
      ["Straddle Planche"],
      ["Half Lay Planche"],
      ["Full Planche", "Planche"],
    ],
  },
  {
    skill: "Front Lever",
    steps: [
      ["Tuck Front Lever"],
      ["Advanced Tuck Front Lever", "Adv Tuck Front Lever"],
      ["One Leg Front Lever", "Single Leg Front Lever"],
      ["Straddle Front Lever"],
      ["Half Lay Front Lever"],
      ["Full Front Lever", "Front Lever"],
    ],
  },
  {
    skill: "Pistol Squat",
    steps: [
      ["Split Squat"],
      ["Bulgarian Split Squat"],
      ["Assisted Pistol Squat", "Assisted Pistol"],
      ["Box Pistol Squat", "Box Pistol"],
      ["Pistol Squat", "Pistol"],
    ],
  },
  {
    skill: "Muscle Up",
    steps: [
      ["Pull-up"],
      ["Chest-to-Bar Pull-up", "C2B Pull-up"],
      ["High Pull-up"],
      ["Muscle-up Negative", "Negative Muscle-up"],
      ["Band-Assisted Muscle-up", "Assisted Muscle-up", "Banded Muscle-up"],
      ["Muscle-up", "Bar Muscle-up"],
      ["Strict Muscle-up"],
    ],
  },
];

/** Ignore case, spacing, punctuation and plurals; treat "handstand push-up" as "HSPU". */
const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/(pushup|squat|up|lever|planche|negative|lean|stand|pistol)s$/, "$1")
    .replace("handstandpushup", "hspu")
    .replace(/hspus$/, "hspu");

/**
 * The next step after a known exercise: a name, `null` if it is already the last step of its ladder, or
 * `undefined` if it is not on any ladder (only exact steps match, so variations are not guessed at).
 */
export function ladderSuggestion(exerciseName: string): string | null | undefined {
  const key = normalize(exerciseName);
  for (const { steps } of PROGRESSION_LADDERS) {
    const i = steps.findIndex((names) => names.some((n) => normalize(n) === key));
    if (i >= 0) return steps[i + 1]?.[0] ?? null;
  }
  return undefined;
}
