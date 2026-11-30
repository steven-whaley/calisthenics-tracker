/** Body-part tags an exercise can carry (stored as these keys in `exercises.body_parts`). */
export const BODY_PARTS = ["chest", "back", "shoulders", "arms", "legs", "core", "full_body"] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export const BODY_PART_LABELS: Record<BodyPart, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  arms: "Arms",
  legs: "Legs",
  core: "Core",
  full_body: "Full body",
};

/** Keep only known tags (unique, in the canonical order); anything else is dropped. */
export function parseBodyParts(values: unknown): BodyPart[] {
  const given = new Set(Array.isArray(values) ? values.map(String) : values == null ? [] : [String(values)]);
  return BODY_PARTS.filter((p) => given.has(p));
}

/** Does an exercise match the active filter? No filter matches everything; otherwise any shared tag matches. */
export function matchesBodyParts(exerciseParts: readonly string[], filter: readonly BodyPart[]): boolean {
  return filter.length === 0 || filter.some((p) => exerciseParts.includes(p));
}
