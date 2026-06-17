// ─── VirtuaGym internal data model (reverse-engineered) ─────────────────────

/** One slot in the 10-slot sets/rest arrays the API uses. 0 = inactive. */
export type ApiSlotsArray = [
  number, number, number, number, number,
  number, number, number, number, number,
];

export interface ApiExercise {
  activity_id: number;
  activity_instance_id: number;
  name: string;
  thumbnail: string | null;
  pro: boolean;
  type: string;
  video: string | null;
  youtube: string;
  cover_image: string | null;
  url: string;
  duration: { hours: number; minutes: number; seconds: number };
  calories: string | number;
  sets: (string | number)[];        // 10 slots; reps or seconds
  rest: (string | number)[];        // 10 slots; seconds per set
  notes: { lang: string; value: string }[];
  has_distance: string | number;
  speed: string | number;
  distance: string | number;
  description: string;
  rest_after: string | number;
  grade: string | number;
  time_based: "0" | "1" | 0 | 1;
  repetition_max: string | number;
  intensity: { radio: string; level: string | number; value: number; type: string };
  weights: (string | number)[];
  uses_weights: boolean;
  superset_with_next_act: boolean;
}

export interface ApiDay {
  id: number;
  names: { lang: string; value: string }[];
  exercises?: ApiExercise[];
}

export interface ApiPlanPayload {
  lang: string;
  languages: string[];
  plan_id: string;
  picture: string;
  names: { lang: string; value: string }[];
  tags: { lang: string; value: string }[];
  descriptions: { lang: string; value: string }[];
  goal: number;
  difficulty: number;
  days_per_week: number;
  total_duration: number;
  repetitions: number;
  rest: string;
  sets: number[];
  has_weights: boolean;
  days: ApiDay[];
  is_circuit_training?: number;
  privacy_setting?: string | number;
}

// ─── High-level domain model (what you write in plans/*.ts) ─────────────────

/** A single set: reps-based or time-based, with rest in seconds after. */
export type SetDef =
  | { reps: number; rest: number }
  | { duration: number; rest: number }; // time_based

export interface ExerciseDef {
  /** Exact French name as it exists in VirtuaGym (custom or standard lib). */
  name: string;
  /** 'custom' = filter is_custom=1 in search; 'standard' = no filter. */
  source: "custom" | "standard";
  sets: SetDef[];
  /** French note shown in the app for this exercise. */
  note?: string;
  /**
   * Intensity level 1–5 shown in the VirtuaGym exercise detail.
   * 1 = très léger (mobilité, correctif), 3 = modéré, 5 = max.
   * Default: 2 (correctif/rééducation).
   */
  intensityLevel?: 1 | 2 | 3 | 4 | 5;
  /**
   * If the name isn't found verbatim, try these terms in order.
   * Useful for standard-library exercises whose VirtuaGym name is uncertain.
   */
  searchFallbacks?: string[];
}

export interface TrainingDayDef {
  /** Label shown in VirtuaGym (e.g. "Séance A — Push correctif"). */
  name: string;
  exercises: ExerciseDef[];
}

export interface TrainingPlanDef {
  /** Matches the plan already created in VirtuaGym. */
  planId: string;
  /** French name of the plan. */
  name: string;
  /** VirtuaGym goal code: 2 = Se muscler (see GOAL_CODES). */
  goalCode: number;
  /** VirtuaGym difficulty code: 1 = Débutant (see DIFFICULTY_CODES). */
  difficultyCode: number;
  daysPerWeek: number;
  repetitions: number;
  days: TrainingDayDef[];
}

// VirtuaGym enum mappings
export const GOAL_CODES = {
  "Perdre du poids": 1,
  "Se muscler": 2,
  "Être en bonne forme": 3,
  "Augmenter la flexibilité": 4,
  "Loisir": 5,
} as const;

export const DIFFICULTY_CODES = {
  Débutant: 1,
  Intermédiaire: 2,
  Avancé: 3,
} as const;
