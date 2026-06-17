# VirtuaGym MCP — Specification

## Overview

An MCP server that wraps the VirtuaGym internal API, letting a Claude client
create and manage training plans by writing typed TypeScript — not by clicking
around in a browser.

The client describes a plan in high-level terms; the MCP resolves exercise
names to `activity_id`s, builds the correct JSON payload, and calls the API.

---

## Architecture

```
Claude client  ──[MCP tools]──▶  virtuagym-mcp  ──[HTTP]──▶  VirtuaGym API
                                      │
                                      ├── Activity cache (local JSON)
                                      └── Exercise name translator
```

### Components

| File | Role |
|---|---|
| `src/types.ts` | Domain types (TrainingPlanDef, ExerciseDef, SetDef, …) |
| `src/api.ts` | Raw HTTP client (search, save, fetch plan) |
| `src/translator.ts` | Planned name → {activity_id, vg_name} resolver |
| `src/cache.ts` | Local activity cache (see §Cache) |
| `src/mcp/server.ts` | MCP server entry-point |
| `src/mcp/tools.ts` | MCP tool definitions |
| `src/plans/*.ts` | Typed plan data files (one per programme) |

---

## Exercise Name Translator

The translator bridges the gap between "what you'd call an exercise in French"
and "what VirtuaGym actually named it in its database."

### Translation table — `src/translator.ts`

```ts
export const EXERCISE_TRANSLATIONS: Record<string, {
  activity_id: number;
  vg_name: string;                // Exact VirtuaGym name
  source: "custom" | "standard";
  note?: string;                  // If the mapping is lossy
}> = {
  // ── Custom exercises (created via /activities/new) ──────────────────
  "Extension thoracique - Rouleau":     { activity_id: 653804, vg_name: "Extension thoracique - Rouleau",     source: "custom" },
  "Open books":                         { activity_id: 653805, vg_name: "Open books",                         source: "custom" },
  "Wall slides":                        { activity_id: 653806, vg_name: "Wall slides",                        source: "custom" },
  "Bottoms-up KB press half-kneeling":  { activity_id: 653807, vg_name: "Bottoms-up KB press half-kneeling",  source: "custom" },
  "Serratus push-up":                   { activity_id: 653808, vg_name: "Serratus push-up",                   source: "custom" },
  "Bear crawl hold":                    { activity_id: 653809, vg_name: "Bear crawl hold",                    source: "custom" },
  "Cross-body stretch":                 { activity_id: 653810, vg_name: "Cross-body stretch",                 source: "custom" },
  "Etirement petit pectoral (3 angles)":{ activity_id: 653811, vg_name: "Etirement petit pectoral (3 angles)",source: "custom" },
  "Band pull-apart supine":             { activity_id: 653812, vg_name: "Band pull-apart supine",             source: "custom" },
  "Prone I-Y-T-W banc incline":         { activity_id: 653813, vg_name: "Prone I-Y-T-W banc incline",         source: "custom" },
  "Cable external rotation 90-90":      { activity_id: 653814, vg_name: "Cable external rotation 90-90",      source: "custom" },
  "Pallof press anti-rotation":         { activity_id: null,   vg_name: "Pallof press anti-rotation",         source: "custom",   note: "ID not yet confirmed — re-search or create" },
  "Wall slides - foam roller":          { activity_id: 653815, vg_name: "Wall slides - foam roller",          source: "custom" },
  "Hammer Strength press unilateral":   { activity_id: 653816, vg_name: "Hammer Strength press unilateral",   source: "custom" },
  "Prone trap raise Y banc incline":    { activity_id: 653817, vg_name: "Prone trap raise Y banc incline",    source: "custom" },
  "Rotation externe banc plat ventre":  { activity_id: 653818, vg_name: "Rotation externe banc plat ventre",  source: "custom" },
  "Serratus punch supine":              { activity_id: 653819, vg_name: "Serratus punch supine",              source: "custom" },
  "Planche laterale":                   { activity_id: 653820, vg_name: "Planche laterale",                   source: "custom" },
  "Etirement grand dorsal genou":       { activity_id: null,   vg_name: "Etirement grand dorsal genou",       source: "custom",   note: "To create via /activities/new" },

  // ── Standard library exercises ───────────────────────────────────────
  "Shoulder press machine":             { activity_id: 370558, vg_name: "Shoulder press - Plateloaded",       source: "standard", note: "Plateloaded ≈ machine à plaques, prise neutre" },
  "Face pull cable":                    { activity_id: 70175,  vg_name: "Face pull - Pulley",                 source: "standard" },
  "Lat pulldown prise neutre":          { activity_id: 20534,  vg_name: "Lat pulldown narrow grip",           source: "standard" },
  "Seated row machine":                 { activity_id: 506,    vg_name: "Rowing - Machine à poulie",          source: "standard" },
  "Reverse pec deck":                   { activity_id: 9173,   vg_name: "Reverse pectoral fly machine",       source: "standard" },
  "Cable row hauteur poitrine":         { activity_id: 502,    vg_name: "Rowing horizontal - Poulie",         source: "standard" },
  "Rotation externe DB décubitus":      { activity_id: 653818, vg_name: "Rotation externe banc plat ventre",  source: "custom",   note: "Même mouvement — position décubitus vs prone selon la note" },
};
```

**Resolution priority:**
1. Check translation table → exact hit → use `activity_id`
2. If `activity_id === null` → call `searchExercise()` to find/confirm it
3. If search returns no match → fail with clear error (exercise must be created first)

---

## Activity Cache

VirtuaGym has an estimated **10 000–50 000 standard exercises** (IDs up to ~500 000).
Hitting the search API on every `apply` call is slow and fragile.

### Phase 1 — Local JSON cache

```
.cache/
  activities.json       # { [activity_id]: CachedActivity }
  activities-meta.json  # { count, fetched_at, version }
```

```ts
interface CachedActivity {
  activity_id: number;
  name: string;          // French name
  name_lower: string;    // for fast substring search
  source: "custom" | "standard";
  type: string;          // "strength" | "cardio" | …
  time_based: 0 | 1;
}
```

Resolution in Phase 1: `translator.ts` hits local JSON first, falls back to live
search if not found.

### Phase 2 — Cloudflare D1 (SQLite at the edge)

Migrate the cache to a D1 database for cross-machine access and richer queries.

Schema:
```sql
CREATE TABLE activities (
  activity_id  INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  name_lower   TEXT NOT NULL,
  source       TEXT NOT NULL CHECK(source IN ('custom','standard')),
  type         TEXT NOT NULL,
  time_based   INTEGER NOT NULL DEFAULT 0,
  fetched_at   TEXT NOT NULL
);
CREATE INDEX idx_name_lower ON activities(name_lower);
```

MCP reads D1 via Cloudflare Workers binding when `CLOUDFLARE_D1_*` env vars are set;
falls back to local JSON otherwise.

### Hydration strategy (same for both phases)

The search endpoint (`/exercise/ajax?action=search_exercises_plan_creator`)
returns up to 20 results per page with a `page` param.

```
for letter in a-z:
  for is_custom in [0, 1]:
    for page in 1..N:
      GET /exercise/ajax?searchfield=<letter>&is_custom=<>&page=<page>
      parse HTML: <li id="NNNN"> + <div class="exercise_name" title="...">
      stop when page returns 0 results
      → upsert into cache
```

Estimated: 26 letters × ~30 pages avg × 2 = ~1 600 requests.
At ~250 ms/req → ~7 min, one-time. Cache TTL: 7 days.

### MCP tool: `cache_activities`

```ts
{
  name: "cache_activities",
  description: "Download and cache all VirtuaGym activities. Run once or when cache is stale (>7 days).",
  inputSchema: {
    type: "object",
    properties: {
      force: { type: "boolean", description: "Re-download even if cache is fresh" },
      target: { type: "string", enum: ["local", "d1"], default: "local" }
    }
  }
}
```

---

## MCP Tools

### `list_exercises`
Search the local cache for exercises by name or keyword.

```ts
input:  { query: string; source?: "custom" | "standard" | "all" }
output: Array<{ activity_id: number; name: string; source: string }>
```

### `get_plan`
Fetch the current saved plan from VirtuaGym and return it in the same
`TrainingPlanDef` format used by the client. Enables verification:
**saved plan == intended plan**.

```ts
input:  { plan_id: string }
output: {
  meta: { name, goal, difficulty, days_per_week },
  days: Array<{
    name: string;
    exercises: Array<{
      activity_id: number;
      name: string;
      sets: Array<{ reps?: number; duration?: number; rest: number }>;
      time_based: boolean;
      note: string;
    }>
  }>
}
```

Endpoint reverse-engineered: `GET /user/morgancebe-19ad5029/exercise/trainingplan`
with plan_id filter (or direct API, TBD — may need a separate endpoint).

### `apply_plan`
Resolve all exercise names in a `TrainingPlanDef`, build the payload, and
POST to VirtuaGym. Returns a diff vs. current saved plan.

```ts
input:  TrainingPlanDef (see src/types.ts)
output: {
  success: boolean;
  plan_id: string;
  diff: {
    added: string[];      // exercise names added
    removed: string[];    // exercise names removed
    changed: string[];    // config changed
  }
}
```

### `create_exercise`
Create a custom exercise in the VirtuaGym database. Updates the local cache
and translation table.

```ts
input:  { name: string; time_based?: boolean }
output: { activity_id: number; name: string }
```

Endpoint: `POST /activities/new` (same flow as the browser UI).

### `verify_plan`
Compare a local `TrainingPlanDef` against the plan currently saved in VirtuaGym.
Returns human-readable diff.

```ts
input:  { local_plan: TrainingPlanDef }
output: { match: boolean; diff: string }
```

---

## MCP Server Setup (Bun)

```ts
// src/mcp/server.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { tools } from "./tools.ts";

const server = new McpServer({ name: "virtuagym", version: "1.0.0" });
tools.forEach((t) => server.tool(t.name, t.description, t.schema, t.handler));

const transport = new StdioServerTransport();
await server.connect(transport);
```

Add to `~/.claude.json` mcpServers:
```json
"virtuagym": {
  "type": "stdio",
  "command": "bun",
  "args": ["/Users/moka/dev/scripts/fitnesspark/src/mcp/server.ts"],
  "env": {}
}
```

---

## Endpoints Summary (reverse-engineered)

| Operation | Method | URL | Body / Params |
|---|---|---|---|
| Search exercises | GET | `/user/{uid}/exercise/ajax` | `action=search_exercises_plan_creator&searchfield=...&is_custom=0\|1&page=N` |
| Save / update plan | POST | `/user/{uid}/exercise/workout-editor` | `action=update_plan&data=<encoded JSON>&plan_id=...` |
| Create custom exercise | POST | `/activities/new` | TBD — needs browser intercept |
| Fetch plan (verify) | GET | TBD | TBD |

**Auth:** session cookies from `.gstack/browse-states/fitnesspark-session.json`
(keys: `virtuagym_sid`, `vg-user-access-token`, `virtuagym_u`, `virtuagym_k`)

---

## Data Model — `ApiExercise` (wire format)

```ts
{
  activity_id: number,      // VirtuaGym DB ID
  name: string,             // FR display name
  sets: number[],           // 10-slot array; 0 = inactive slot
  rest: number[],           // 10-slot array; seconds
  time_based: "0" | "1",   // "1" = duration-based, "0" = reps-based
  notes: [{ lang: "fr", value: string }],
  // … thumbnail, type, video, etc. (cosmetic)
}
```

The 10-slot array is VirtuaGym's fixed schema. Only the first N slots are active.
Inactive slots are 0. Max sets = 10, min sets = 1.

---

## Open Questions

1. **`create_exercise` endpoint** — need to intercept the POST from `/activities/new`
   (browser + XHR interceptor on save click, same method as save plan discovery).

2. **`get_plan` endpoint** — the training plan list page loads plans via an unknown
   endpoint. Needs another intercept session.

3. **Pallof press anti-rotation** activity_id — created but not found via search.
   Possibly indexed differently. Try searching with "Pallof" while logged in via browser.

4. **Cache hydration** — confirm the search API accepts `searchfield` as a single letter
   and returns paginated results. Test pagination boundary.

5. **Session expiry** — cookies expire. MCP should detect 302 redirects to /login
   and surface a clear error: "Session expired — run `$B connect` to re-authenticate."
