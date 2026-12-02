import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email").notNull(),
  name: text("name"),
  image: text("image"),
  // Profile preferences
  unit: text("unit", { enum: ["lb", "kg"] }).notNull().default("lb"),
  rounding: real("rounding").notNull().default(5),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category", { enum: ["upper", "lower", "other", "bodyweight", "weighted_bodyweight"] }).notNull().default("upper"),
    startingTm: real("starting_tm").notNull(),
    trainingMax: real("training_max").notNull(),
    increment: real("increment").notNull(),
    progression: text("progression", { enum: ["531", "pyramid", "reverse_pyramid", "straight_sets", "duration", "reps"] })
      .notNull()
      .default("531"),
    // Straight sets only: sets x reps
    setCount: integer("set_count"),
    repTarget: integer("rep_target"),
    // Duration exercises: rep_target holds the target seconds per set; this is added to it after a successful week.
    durationIncrement: integer("duration_increment"),
    // Bodyweight-only ("reps") exercises have no weights: starting_tm / training_max / increment are stored as 0.
    // The next variation the user moves on to (e.g. Pike HSPU -> Elevated pike HSPU).
    nextProgression: text("next_progression"),
    cyclesPerBlock: integer("cycles_per_block").notNull().default(2),
    currentCycle: integer("current_cycle").notNull().default(1),
    currentWeek: integer("current_week").notNull().default(1),
    // 5/3/1-type progressions: how many times the exercise is done each week (same rep scheme every time),
    // and how many of those sessions are already done in the current week.
    sessionsPerWeek: integer("sessions_per_week").notNull().default(1),
    weekSessionsDone: integer("week_sessions_done").notNull().default(0),
    blockNumber: integer("block_number").notNull().default(1),
    jokersEnabled: boolean("jokers_enabled").notNull().default(false),
    archived: boolean("archived").notNull().default(false),
    /** Body-part tags (keys from lib/bodyParts.ts), used to filter the exercise list. */
    bodyParts: text("body_parts").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("exercises_user_idx").on(t.userId)],
);

// Library of default exercises offered to every user. Global (not per-user): suggestions only, with no training max.
// A user's own exercise row is created from an entry when they set it up.
export const exerciseCatalog = pgTable(
  "exercise_catalog",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    category: text("category", { enum: ["upper", "lower", "other", "bodyweight", "weighted_bodyweight"] }).notNull().default("upper"),
    progression: text("progression", { enum: ["531", "pyramid", "reverse_pyramid", "straight_sets", "duration"] }).notNull().default("531"),
    // Suggested sets x reps (reps = seconds for duration); placeholders the user can change.
    setCount: integer("set_count"),
    repTarget: integer("rep_target"),
    durationIncrement: integer("duration_increment"),
    /** Body-part tags (keys from lib/bodyParts.ts), copied to a user's exercise when they set it up from the library. */
    bodyParts: text("body_parts").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("exercise_catalog_name_idx").on(sql`lower(${t.name})`)],
);

// How-to videos attached to a library exercise; copied to a user's exercise when they set it up from the library.
export const exerciseCatalogVideos = pgTable(
  "exercise_catalog_videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    catalogId: uuid("catalog_id").notNull().references(() => exerciseCatalog.id, { onDelete: "cascade" }),
    youtubeId: text("youtube_id").notNull(),
    title: text("title").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("exercise_catalog_videos_unique").on(t.catalogId, t.youtubeId)],
);

// YouTube how-to videos attached to an exercise (embedded on its page).
export const exerciseVideos = pgTable(
  "exercise_videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
    youtubeId: text("youtube_id").notNull(),
    title: text("title").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("exercise_videos_exercise_idx").on(t.exerciseId),
    uniqueIndex("exercise_videos_unique").on(t.exerciseId, t.youtubeId),
  ],
);

/** A reusable warm-up checklist (one item per line), attachable to any number of templates. Not tracked. */
export const warmups = pgTable(
  "warmups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    items: text("items").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("warmups_user_idx").on(t.userId)],
);

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Archived templates are hidden from the dashboard and can't be started; they can be restored. */
    archived: boolean("archived").notNull().default(false),
    /** Optional saved warm-up shown as a checklist at the top of this template's workout. */
    warmupId: uuid("warmup_id").references(() => warmups.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("templates_user_idx").on(t.userId)],
);

export const templateExercises = pgTable(
  "template_exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    templateId: uuid("template_id").notNull().references(() => templates.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [index("template_exercises_template_idx").on(t.templateId)],
);

// One training day built from a template (or a single ad-hoc exercise); groups that day's workouts.
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    templateId: uuid("template_id").references(() => templates.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    performedOn: date("performed_on", { mode: "string" }).notNull(),
    /** Total time spent in the workout, from the in-form workout timer (null if it wasn't used). */
    durationSeconds: integer("duration_seconds"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("sessions_user_date_idx").on(t.userId, t.performedOn)],
);

export const workouts = pgTable(
  "workouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id").notNull().references(() => exercises.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "cascade" }),
    performedOn: date("performed_on", { mode: "string" }).notNull().defaultNow(),
    blockNumber: integer("block_number").notNull(),
    cycle: integer("cycle").notNull(),
    week: integer("week").notNull(),
    trainingMax: real("training_max").notNull(),
    notes: text("notes"),
    completedAt: timestamp("completed_at").notNull().defaultNow(),
  },
  (t) => [
    index("workouts_exercise_idx").on(t.exerciseId),
    index("workouts_user_date_idx").on(t.userId, t.performedOn),
  ],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workoutId: uuid("workout_id").notNull().references(() => workouts.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["main", "joker"] }).notNull(),
    setNumber: integer("set_number").notNull(),
    targetWeight: real("target_weight").notNull(),
    targetReps: integer("target_reps").notNull(),
    isAmrap: boolean("is_amrap").notNull().default(false),
    actualWeight: real("actual_weight"),
    actualReps: integer("actual_reps"),
    /** Rest taken after this set, in seconds (chosen from the rest timer; null if none). */
    restSeconds: integer("rest_seconds"),
  },
  (t) => [index("workout_sets_workout_idx").on(t.workoutId)],
);

/** User-submitted issues; each one is also created as a GitHub issue. */
export const issueReports = pgTable(
  "issue_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["bug", "feature", "other"] }).notNull(),
    title: text("title").notNull(),
    githubNumber: integer("github_number").notNull(),
    githubUrl: text("github_url").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("issue_reports_user_idx").on(t.userId, t.createdAt)],
);

/** An unfinished workout, saved as sets are logged so it survives navigating away or switching devices. */
export const workoutDrafts = pgTable(
  "workout_drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** "<exerciseId>:<cycle>:<week>,..." identifying which workout the draft belongs to. */
    draftKey: text("draft_key").notNull(),
    /** JSON object of the form's field values. */
    data: text("data").notNull(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("workout_drafts_user_key_idx").on(t.userId, t.draftKey)],
);

export type User = typeof users.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type Warmup = typeof warmups.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type Workout = typeof workouts.$inferSelect;
export type WorkoutSet = typeof workoutSets.$inferSelect;
export type CatalogExercise = typeof exerciseCatalog.$inferSelect;
export type CatalogVideo = typeof exerciseCatalogVideos.$inferSelect;
export type ExerciseVideo = typeof exerciseVideos.$inferSelect;
export type IssueReport = typeof issueReports.$inferSelect;
