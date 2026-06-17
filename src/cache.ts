/**
 * cache.ts — Local activity cache reader.
 * Reads .cache/activities.json built by cache-activities.ts.
 * Used by resolveActivityId() before falling back to live search.
 */

import { readFileSync, existsSync } from "fs";
import { join } from "path";

const ROOT = new URL("..", import.meta.url).pathname;
const CACHE_FILE = join(ROOT, ".cache", "activities.json");
const META_FILE = join(ROOT, ".cache", "activities-meta.json");

export interface CachedActivity {
  activity_id: number;
  name: string;
  name_lower: string;
  source: "custom" | "standard";
  type: string;
  time_based: 0 | 1;
}

type ActivityCache = Record<number, CachedActivity>;

let _cache: ActivityCache | null = null;
let _byNameLower: Map<string, CachedActivity> | null = null;

function load(): ActivityCache {
  if (_cache) return _cache;
  if (!existsSync(CACHE_FILE)) return {};
  _cache = JSON.parse(readFileSync(CACHE_FILE, "utf8"));
  return _cache!;
}

function byNameLower(): Map<string, CachedActivity> {
  if (_byNameLower) return _byNameLower;
  const cache = load();
  _byNameLower = new Map();
  for (const item of Object.values(cache)) {
    _byNameLower.set(item.name_lower, item);
  }
  return _byNameLower;
}

/** Exact name lookup (case-insensitive). Returns undefined if not in cache. */
export function lookupByName(
  name: string,
  source?: "custom" | "standard"
): CachedActivity | undefined {
  const hit = byNameLower().get(name.toLowerCase());
  if (!hit) return undefined;
  if (source && hit.source !== source) return undefined;
  return hit;
}

/** Substring search in cache. Returns up to `limit` results. */
export function searchCache(
  query: string,
  source?: "custom" | "standard",
  limit = 20
): CachedActivity[] {
  const q = query.toLowerCase();
  const results: CachedActivity[] = [];
  for (const item of Object.values(load())) {
    if (source && item.source !== source) continue;
    if (item.name_lower.includes(q)) {
      results.push(item);
      if (results.length >= limit) break;
    }
  }
  return results;
}

export function cacheSize(): number {
  return Object.keys(load()).length;
}

export function cacheMeta(): { count: number; fetched_at: string } | null {
  if (!existsSync(META_FILE)) return null;
  return JSON.parse(readFileSync(META_FILE, "utf8"));
}
