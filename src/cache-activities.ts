/**
 * cache-activities.ts
 * Crawl toute la bibliothèque VirtuaGym et sauvegarde dans .cache/activities.json
 *
 * Stratégie : search par lettre (a-z) × is_custom (0/1) × pages
 * Usage : bun run src/cache-activities.ts
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

const ROOT = new URL("..", import.meta.url).pathname;
const CACHE_DIR = join(ROOT, ".cache");
const CACHE_FILE = join(CACHE_DIR, "activities.json");
const META_FILE = join(CACHE_DIR, "activities-meta.json");

const BASE = "https://fitnesspark-montreuil.virtuagym.com";
const USER_PATH = "/user/morgancebe-19ad5029";

// ─── Cookies ────────────────────────────────────────────────────────────────

function loadCookies(): string {
  const sessionPath = join(ROOT, ".gstack/browse-states/fitnesspark-session.json");
  const session = JSON.parse(readFileSync(sessionPath, "utf8"));
  return (session.cookies as any[])
    .filter((c) => c.domain?.includes("virtuagym.com") || c.domain?.includes("fitnesspark"))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

const COOKIE = loadCookies();
const HEADERS = {
  Cookie: COOKIE,
  "X-Requested-With": "XMLHttpRequest",
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
};

// ─── HTML parser ─────────────────────────────────────────────────────────────

interface Activity {
  activity_id: number;
  name: string;
  name_lower: string;
  source: "custom" | "standard";
  type: string;
  time_based: 0 | 1;
}

function parseHtml(html: string, source: "custom" | "standard"): Activity[] {
  const results: Activity[] = [];
  // Split on <li — each part starting with attributes of one <li>
  const parts = html.split("<li ");
  const idRe = /id="(\d+)"/;
  const nameRe = /exercise_name"[^>]*title="([^"]+)"/;
  const typeRe = /data-exercise-type="([^"]+)"/;
  const timeRe = /data-time-based="(\d)"/;

  for (const part of parts) {
    // Only keep <li> items that have an exercise class
    if (!part.includes('class="exercise') && !part.includes("class='exercise")) continue;

    const idM = idRe.exec(part);
    if (!idM) continue;
    const nmM = nameRe.exec(part);
    if (!nmM) continue;

    const typeM = typeRe.exec(part);
    const timeM = timeRe.exec(part);

    results.push({
      activity_id: Number(idM[1]),
      name: nmM[1],
      name_lower: nmM[1].toLowerCase(),
      source,
      type: typeM?.[1] ?? "strength",
      time_based: timeM ? (Number(timeM[1]) as 0 | 1) : 0,
    });
  }
  return results;
}

// ─── Fetch one page ──────────────────────────────────────────────────────────

async function fetchPage(
  letter: string,
  isCustom: 0 | 1,
  page: number
): Promise<Activity[]> {
  const params = new URLSearchParams({
    action: "search_exercises_plan_creator",
    searchfield: letter,
    is_custom: String(isCustom),
    exercise_type: "",
    equipment: "",
    bodypart: "",
    muscle_group: "",
    exercise_difficulty: "",
    primal_joints: "",
    motion: "",
    page: String(page),
  });

  const url = `${BASE}${USER_PATH}/exercise/ajax?${params}`;
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();
  const source = isCustom === 1 ? "custom" : "standard";
  return parseHtml(html, source);
}

// ─── Sleep helper ────────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Main crawl ──────────────────────────────────────────────────────────────

function flush(cache: Record<number, Activity>, partial = false) {
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 0));
  writeFileSync(
    META_FILE,
    JSON.stringify(
      {
        count: Object.keys(cache).length,
        fetched_at: new Date().toISOString(),
        version: 1,
        partial,
      },
      null,
      2
    )
  );
}

async function crawl() {
  mkdirSync(CACHE_DIR, { recursive: true });

  const cache: Record<number, Activity> = existsSync(CACHE_FILE)
    ? JSON.parse(readFileSync(CACHE_FILE, "utf8"))
    : {};

  const prevCount = Object.keys(cache).length;
  console.log(`Starting crawl (${prevCount} already cached)\n`);

  const letters = "abcdefghijklmnopqrstuvwxyz".split("");
  const extraTerms = ["0", "1", "2", "3", "4", "5", "à", "é", "è", "ê", "ç", "ô", "î"];
  const terms = [...letters, ...extraTerms];

  let newItems = 0;
  let newSinceFlush = 0;
  const FLUSH_EVERY = 200; // write to disk every 200 new items

  for (const term of terms) {
    for (const isCustom of [0, 1] as const) {
      let page = 1;
      let consecutive_empty = 0;

      while (true) {
        try {
          const items = await fetchPage(term, isCustom, page);

          if (items.length === 0) {
            consecutive_empty++;
            if (consecutive_empty >= 2) break;
            page++;
            await sleep(100);
            continue;
          }

          consecutive_empty = 0;
          let pageNew = 0;

          for (const item of items) {
            if (!cache[item.activity_id]) {
              cache[item.activity_id] = item;
              newItems++;
              pageNew++;
              newSinceFlush++;
            } else if (isCustom === 1 && cache[item.activity_id].source !== "custom") {
              cache[item.activity_id].source = "custom";
            }
          }

          process.stdout.write(
            `\r  "${term}" is_custom=${isCustom} p${page}: ${items.length} items (+${pageNew} new) | total cached: ${Object.keys(cache).length}   `
          );

          // Incremental flush
          if (newSinceFlush >= FLUSH_EVERY) {
            flush(cache, true);
            newSinceFlush = 0;
          }

          page++;
          await sleep(150);
        } catch (e) {
          console.error(`\n  Error on "${term}" is_custom=${isCustom} p${page}: ${(e as Error).message}`);
          flush(cache, true); // always flush on error too
          newSinceFlush = 0;
          await sleep(1000);
          break;
        }
      }
    }

    // Flush at end of each letter (term boundary)
    flush(cache, true);
    newSinceFlush = 0;
  }

  // Final flush — mark as complete
  flush(cache, false);

  console.log(`\n\nDone.`);
  console.log(`  Total unique activities cached: ${Object.keys(cache).length}`);
  console.log(`  New this run: ${newItems}`);
  console.log(`  Cache written to: ${CACHE_FILE}`);
}

crawl().catch((e) => {
  console.error("Fatal:", e.message);
  process.exit(1);
});
