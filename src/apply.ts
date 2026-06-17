/**
 * apply.ts — Build the full plan payload and POST it to VirtuaGym.
 *
 * Usage:
 *   bun run src/apply.ts [--dry-run] [--day=A|B|C|all]
 *
 * The script:
 *   1. Resolves activity_id for every exercise (search API)
 *   2. Builds the ApiPlanPayload
 *   3. POSTs to /exercise/workout-editor (update_plan)
 */

import { planEpaules } from "./plans/epaules.ts";
import { resolveActivityId, buildApiExercise, savePlan } from "./api.ts";
import type { TrainingPlanDef, ExerciseDef, SetDef, ApiDay, ApiPlanPayload } from "./types.ts";

// ─── CLI args ────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const dayFilter = args.find((a) => a.startsWith("--day="))?.split("=")[1] ?? "all";

// ─── Resolve all activity_ids ────────────────────────────────────────────────

async function resolveAll(
  plan: TrainingPlanDef
): Promise<Map<string, number>> {
  const seen = new Map<string, number>(); // name → activity_id

  for (const day of plan.days) {
    for (const ex of day.exercises) {
      if (seen.has(ex.name)) continue;

      process.stdout.write(`  Resolving "${ex.name}" (${ex.source})... `);
      try {
        const id = await resolveActivityId(ex.name, ex.source, ex.searchFallbacks);
        seen.set(ex.name, id);
        console.log(`id=${id}`);
      } catch (e) {
        console.error(`FAILED: ${(e as Error).message}`);
        // Insert placeholder so we fail loudly later
        seen.set(ex.name, -1);
      }
    }
  }

  return seen;
}

// ─── Build API payload ───────────────────────────────────────────────────────

function normaliseSets(
  sets: SetDef[]
): Array<{ reps?: number; duration?: number; rest: number }> {
  return sets.map((s) =>
    "duration" in s
      ? { duration: s.duration, rest: s.rest }
      : { reps: s.reps, rest: s.rest }
  );
}

function buildPayload(
  plan: TrainingPlanDef,
  activityIds: Map<string, number>
): ApiPlanPayload {
  const days: ApiDay[] = plan.days.map((dayDef, idx) => {
    const exercises = dayDef.exercises.map((ex) => {
      const id = activityIds.get(ex.name);
      if (!id || id === -1)
        throw new Error(`No activity_id for "${ex.name}"`);

      return buildApiExercise(id, ex.name, normaliseSets(ex.sets), ex.note, ex.intensityLevel);
    });

    return {
      id: idx + 1,
      names: [{ lang: "fr", value: dayDef.name }],
      exercises,
    };
  });

  return {
    lang: "fr",
    languages: ["fr"],
    plan_id: plan.planId,
    picture: "images/workout/default/01.jpg",
    names: [{ lang: "fr", value: plan.name }],
    tags: [{ lang: "fr", value: "" }],
    descriptions: [{ lang: "fr", value: "" }],
    goal: plan.goalCode,
    difficulty: plan.difficultyCode,
    days_per_week: plan.daysPerWeek,
    total_duration: 0,  // recalculated server-side
    repetitions: plan.repetitions,
    rest: "",
    sets: Array(10).fill(0),
    has_weights: false,
    days,
    is_circuit_training: 0,
    privacy_setting: 0,
  };
}

// ─── Filter days ─────────────────────────────────────────────────────────────

function filterDays(plan: TrainingPlanDef, filter: string): TrainingPlanDef {
  if (filter === "all") return plan;
  const map: Record<string, string> = { A: "Séance A", B: "Séance B", C: "Séance C" };
  const prefix = map[filter.toUpperCase()];
  if (!prefix) throw new Error(`Unknown day filter: ${filter}`);
  return {
    ...plan,
    days: plan.days.filter((d) => d.name.startsWith(prefix)),
  };
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const plan = filterDays(planEpaules, dayFilter);

  console.log(`\n🏋 Applying "${plan.name}" (day filter: ${dayFilter})`);
  console.log(`   ${plan.days.length} day(s), ${plan.days.reduce((n, d) => n + d.exercises.length, 0)} exercises total\n`);

  console.log("→ Resolving activity_ids via search API…");
  const activityIds = await resolveAll(plan);

  // Fail early if any unresolved
  const missing = [...activityIds.entries()].filter(([, v]) => v === -1);
  if (missing.length > 0) {
    console.error(`\n✗ Cannot proceed — unresolved exercises:`);
    missing.forEach(([name]) => console.error(`   • "${name}"`));
    process.exit(1);
  }

  console.log("\n→ Building API payload…");
  const payload = buildPayload(plan, activityIds);

  console.log("\n→ Days to be saved:");
  payload.days.forEach((d) => {
    console.log(`   Jour ${d.id} — "${d.names[0].value}" (${d.exercises?.length ?? 0} exercises)`);
  });

  if (dryRun) {
    console.log("\n[DRY RUN] Payload (first day exercises):");
    console.log(JSON.stringify(payload.days[0]?.exercises?.slice(0, 2), null, 2));
    console.log("\n[DRY RUN] Not saving. Remove --dry-run to apply.");
    return;
  }

  console.log("\n→ Saving plan…");
  await savePlan(payload);
  console.log("\n✓ Done! Check https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/trainingplan");
}

main().catch((e) => {
  console.error("\n✗", e.message);
  process.exit(1);
});
