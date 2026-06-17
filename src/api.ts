/**
 * VirtuaGym API client — wraps the internal endpoints discovered via
 * reverse-engineering the training-plan-creator page JS.
 *
 * Auth: managed by auth.ts (email/password login, session caching)
 * Config: managed by config.ts (club domain, username slug)
 */

import type { ApiExercise, ApiPlanPayload } from "./types.ts";
import { lookupByName, searchCache } from "./cache.ts";
import { lookupAlias } from "./mappings.ts";
import { getConfig } from "./config.ts";
import { getSessionCookies, isSessionExpired, clearSession } from "./auth.ts";

// ─── Shared fetch with auto session refresh ───────────────────────────────────

async function vgFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const cookie = await getSessionCookies();

  const res = await fetch(url, {
    ...init,
    headers: {
      Cookie: cookie,
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      "X-Requested-With": "XMLHttpRequest",
      ...(init.headers as Record<string, string> ?? {}),
    },
    redirect: "manual",
  });

  // Auto-refresh on session expiry
  if (isSessionExpired(res)) {
    console.error("[virtuagym-mcp] Session expired — re-logging in...");
    clearSession();
    const freshCookie = await getSessionCookies();
    return fetch(url, {
      ...init,
      headers: {
        Cookie: freshCookie,
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        "X-Requested-With": "XMLHttpRequest",
        ...(init.headers as Record<string, string> ?? {}),
      },
    });
  }

  return res;
}

// ─── Search exercises ─────────────────────────────────────────────────────────

export interface SearchResult {
  activity_id: number;
  name: string;
  type: string;
  thumbnail: string | null;
  time_based: number;
}

export async function searchExercise(
  term: string,
  isCustom?: boolean
): Promise<SearchResult[]> {
  const { baseUrl, userPath } = getConfig();
  const params = new URLSearchParams({
    action: "search_exercises_plan_creator",
    searchfield: term,
    is_custom: isCustom === true ? "1" : isCustom === false ? "0" : "",
    exercise_type: "",
    equipment: "",
    bodypart: "",
    muscle_group: "",
    exercise_difficulty: "",
    primal_joints: "",
    motion: "",
    page: "1",
  });

  const url = `${baseUrl}${userPath}/exercise/ajax?${params}`;
  const res = await vgFetch(url);
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);

  const html = await res.text();
  const results: SearchResult[] = [];
  const idRe = /id="(\d+)"/;
  const nameRe = /exercise_name"[^>]*title="([^"]+)"/;
  const timeRe = /data-time-based="(\d)"/;

  for (const part of html.split("<li ")) {
    if (!part.includes('class="exercise') && !part.includes("class='exercise")) continue;
    const idM = idRe.exec(part);
    const nmM = nameRe.exec(part);
    if (!idM || !nmM) continue;
    const tbM = timeRe.exec(part);
    results.push({
      activity_id: Number(idM[1]),
      name: nmM[1],
      type: "strength",
      thumbnail: null,
      time_based: tbM ? Number(tbM[1]) : 0,
    });
  }
  return results;
}

// ─── Resolve activity_id ──────────────────────────────────────────────────────

export async function resolveActivityId(
  name: string,
  source: "custom" | "standard",
  fallbacks: string[] = []
): Promise<number> {
  // 1. User-confirmed alias (highest priority)
  const alias = lookupAlias(name);
  if (alias) return alias.activity_id;

  // 2. Exact name in local cache
  const cached = lookupByName(name, source);
  if (cached) return cached.activity_id;

  // Fallbacks in cache
  for (const fb of fallbacks) {
    const fbHit = lookupByName(fb, source);
    if (fbHit) {
      if (fb !== name)
        console.warn(`  ⚠  "${name}" → cache hit via fallback "${fb}" (id=${fbHit.activity_id})`);
      return fbHit.activity_id;
    }
  }

  // Substring search in cache
  const cacheResults = searchCache(name, source, 5);
  const exactInCache = cacheResults.find(
    (r) => r.name.toLowerCase() === name.toLowerCase()
  );
  if (exactInCache) return exactInCache.activity_id;

  // 3. Live search fallback
  console.warn(`  ↗  "${name}" not in cache — hitting live search API`);
  const isCustom = source === "custom" ? true : undefined;

  for (const term of [name, ...fallbacks]) {
    const results = await searchExercise(term, isCustom);
    const exact = results.find((r) => r.name.toLowerCase() === name.toLowerCase());
    if (exact) return exact.activity_id;
    if (results.length > 0 && term !== name) {
      console.warn(`  ⚠  "${name}" → using closest match "${results[0].name}" (id=${results[0].activity_id})`);
      return results[0].activity_id;
    }
  }

  throw new Error(`Could not resolve activity_id for "${name}" (source=${source})`);
}

// ─── Build exercise payload ───────────────────────────────────────────────────

const EMPTY_SLOTS = Array(10).fill(0);

export function buildApiExercise(
  activityId: number,
  name: string,
  sets: Array<{ reps?: number; duration?: number; rest: number }>,
  note?: string,
  intensityLevel: 1 | 2 | 3 | 4 | 5 = 2
): ApiExercise {
  const timeBased = sets.some((s) => "duration" in s);
  const setsArr = [...EMPTY_SLOTS] as number[];
  const restArr = [...EMPTY_SLOTS] as number[];

  sets.forEach((s, i) => {
    setsArr[i] = timeBased ? (s.duration ?? 0) : (s.reps ?? 0);
    restArr[i] = s.rest;
  });

  return {
    activity_id: activityId,
    activity_instance_id: 0,
    name,
    thumbnail: null,
    pro: false,
    type: "strength",
    video: null,
    youtube: "",
    cover_image: null,
    url: "",
    duration: { hours: 0, minutes: 0, seconds: 0 },
    calories: 0,
    sets: setsArr,
    rest: restArr,
    notes: [{ lang: "fr", value: note ?? "" }],
    has_distance: 1,
    speed: 0,
    distance: 0,
    description: "",
    rest_after: sets[sets.length - 1]?.rest ?? 30,
    grade: 0,
    time_based: timeBased ? "1" : "0",
    repetition_max: 0,
    intensity: { radio: "max", level: intensityLevel, value: 0, type: "" },
    weights: Array(10).fill(""),
    uses_weights: false,
    superset_with_next_act: false,
  };
}

// ─── Save plan ────────────────────────────────────────────────────────────────

export async function savePlan(payload: ApiPlanPayload): Promise<void> {
  const { baseUrl, userPath } = getConfig();
  const url = `${baseUrl}${userPath}/exercise/workout-editor`;

  const body = new URLSearchParams({
    action: "update_plan",
    data: encodeURIComponent(JSON.stringify(payload)),
    plan_id: payload.plan_id,
    draft_id: "",
    privacy_setting: String(payload.privacy_setting ?? 0),
    is_circuit_training: String(payload.is_circuit_training ?? 0),
  });

  const res = await vgFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
    body: body.toString(),
  });

  if (!res.ok) throw new Error(`Save failed: ${res.status}`);
  const json = await res.json();
  if (!json.success) throw new Error(`Save rejected: ${JSON.stringify(json)}`);
  console.log(`✓ Plan saved (id=${payload.plan_id})`);
}
