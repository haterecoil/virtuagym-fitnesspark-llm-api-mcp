/**
 * mappings.ts — User-confirmed alias table.
 * Bridges conversational names ("tirage poulie haute prise neutre")
 * to VirtuaGym activity_ids (20534 = "Lat pulldown narrow grip").
 *
 * Stored in .cache/user-mappings.json — committed to git alongside the plan.
 */

import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import { lookupByName } from "./cache.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const MAPPINGS_FILE = join(ROOT, ".cache", "user-mappings.json");

export interface UserMapping {
  alias: string;           // what the user called it (lowercase, trimmed)
  activity_id: number;
  vg_name: string;         // exact VirtuaGym name at time of confirmation
  source: "custom" | "standard";
  confirmed_at: string;    // ISO timestamp
}

type MappingsStore = Record<string, UserMapping>; // keyed by alias lowercase

function load(): MappingsStore {
  if (!existsSync(MAPPINGS_FILE)) return {};
  return JSON.parse(readFileSync(MAPPINGS_FILE, "utf8"));
}

function save(store: MappingsStore) {
  writeFileSync(MAPPINGS_FILE, JSON.stringify(store, null, 2));
}

/**
 * Look up an alias. Returns the mapping or undefined.
 * Checks user-mappings first, then exact name in cache.
 */
export function lookupAlias(name: string): UserMapping | undefined {
  const key = name.trim().toLowerCase();
  const store = load();

  // 1. User-confirmed alias
  if (store[key]) return store[key];

  // 2. Exact name in activity cache (in case it was added after last crawl)
  const cached = lookupByName(name);
  if (cached) {
    return {
      alias: key,
      activity_id: cached.activity_id,
      vg_name: cached.name,
      source: cached.source,
      confirmed_at: "cache",
    };
  }

  return undefined;
}

/**
 * Save a confirmed alias → activity_id mapping.
 * `vg_name` should be the exact VirtuaGym name (from search results).
 */
export function confirmMapping(
  alias: string,
  activityId: number,
  vgName: string,
  source: "custom" | "standard"
): UserMapping {
  const key = alias.trim().toLowerCase();
  const store = load();

  const mapping: UserMapping = {
    alias: key,
    activity_id: activityId,
    vg_name: vgName,
    source,
    confirmed_at: new Date().toISOString(),
  };

  store[key] = mapping;
  save(store);
  return mapping;
}

/** List all saved mappings. */
export function listMappings(): UserMapping[] {
  return Object.values(load()).sort((a, b) => a.alias.localeCompare(b.alias));
}

/** Remove a mapping by alias. */
export function deleteMapping(alias: string): boolean {
  const key = alias.trim().toLowerCase();
  const store = load();
  if (!store[key]) return false;
  delete store[key];
  save(store);
  return true;
}
