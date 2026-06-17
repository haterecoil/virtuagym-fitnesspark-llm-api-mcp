#!/usr/bin/env bun
/**
 * VirtuaGym MCP server.
 * Add to ~/.claude.json mcpServers:
 *
 *   "virtuagym": {
 *     "type": "stdio",
 *     "command": "bun",
 *     "args": ["/Users/moka/dev/scripts/fitnesspark/src/mcp/server.ts"]
 *   }
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { searchCache, cacheMeta, cacheSize } from "../cache.ts";
import { searchExercise, resolveActivityId, buildApiExercise, savePlan } from "../api.ts";
import { confirmMapping, lookupAlias, listMappings, deleteMapping } from "../mappings.ts";
import { planEpaules } from "../plans/epaules.ts";
import type { TrainingPlanDef, SetDef, ApiDay } from "../types.ts";

const server = new McpServer({ name: "virtuagym", version: "1.0.0" });

// ─── list_exercises ───────────────────────────────────────────────────────────

server.registerTool(
  "list_exercises",
  {
    description:
      "Search the local VirtuaGym activity cache by name (substring). Use this to find activity_ids before applying a plan. If the cache is empty, run cache_activities first.",
    inputSchema: z.object({
      query: z.string().describe("Search term (French, partial name OK)"),
      source: z
        .enum(["custom", "standard", "all"])
        .default("all")
        .describe("Filter by exercise origin"),
      limit: z.number().int().min(1).max(100).default(20),
    }),
  },
  async ({ query, source, limit }) => {
    const src = source === "all" ? undefined : source;
    const results = searchCache(query, src, limit);
    const meta = cacheMeta();

    if (results.length === 0 && cacheSize() === 0) {
      return {
        content: [{ type: "text", text: "Cache is empty — run: bun run src/cache-activities.ts" }],
      };
    }

    const header = meta
      ? `Cache: ${meta.count} exercises (fetched ${meta.fetched_at.slice(0, 10)})\n\n`
      : `Cache: ${cacheSize()} exercises\n\n`;

    const rows = results
      .map((r) => `${r.activity_id}\t${r.source.padEnd(8)}\t${r.name}`)
      .join("\n");

    return {
      content: [
        {
          type: "text",
          text:
            header +
            (rows
              ? `activity_id\tsource  \tname\n${"-".repeat(60)}\n${rows}`
              : `No results for "${query}"`),
        },
      ],
    };
  }
);

// ─── search_live ─────────────────────────────────────────────────────────────

server.registerTool(
  "search_live",
  {
    description:
      "Search VirtuaGym live (bypasses cache) for an exercise by name. Useful to find an activity_id that isn't in the cache yet, or to verify a mapping.",
    inputSchema: z.object({
      term: z.string().describe("French search term"),
      is_custom: z
        .boolean()
        .optional()
        .describe("true = custom exercises only, false = standard only, omit = both"),
    }),
  },
  async ({ term, is_custom }) => {
    const results = await searchExercise(term, is_custom);
    if (results.length === 0) {
      return { content: [{ type: "text", text: `No results for "${term}"` }] };
    }
    const rows = results
      .map((r) => `${r.activity_id}\t${r.time_based ? "time" : "reps"}\t${r.name}`)
      .join("\n");
    return {
      content: [{ type: "text", text: `activity_id\ttype\tname\n${"-".repeat(50)}\n${rows}` }],
    };
  }
);

// ─── cache_status ─────────────────────────────────────────────────────────────

server.registerTool(
  "cache_status",
  {
    description: "Show local cache stats: size and age.",
    inputSchema: z.object({}),
  },
  async () => {
    const meta = cacheMeta();
    const size = cacheSize();
    if (!meta || size === 0) {
      return {
        content: [
          { type: "text", text: "Cache empty. Run: bun run src/cache-activities.ts" },
        ],
      };
    }
    const age = Math.round((Date.now() - new Date(meta.fetched_at).getTime()) / 3600000);
    return {
      content: [
        {
          type: "text",
          text: `Cache: ${meta.count} exercises\nFetched: ${meta.fetched_at.slice(0, 19)} (${age}h ago)\nStatus: ${age < 168 ? "fresh ✓" : "stale — re-run cache-activities"}`,
        },
      ],
    };
  }
);

// ─── apply_plan ───────────────────────────────────────────────────────────────

server.registerTool(
  "apply_plan",
  {
    description:
      "Resolve all exercise names in Morgan's épaule plan to activity_ids (cache-first), build the JSON payload, and POST it to VirtuaGym. Overwrites the current plan.",
    inputSchema: z.object({
      day: z
        .enum(["A", "B", "C", "all"])
        .default("all")
        .describe("Which séance to apply (A, B, C, or all)"),
      dry_run: z
        .boolean()
        .default(false)
        .describe("Resolve IDs and show payload preview without saving"),
    }),
  },
  async ({ day, dry_run }) => {
    const plan = filterDays(planEpaules, day);
    const lines: string[] = [
      `Applying "${plan.name}" (day=${day}, dry_run=${dry_run})`,
      `${plan.days.length} day(s), ${countExos(plan)} exercises\n`,
    ];

    const idMap = new Map<string, number>();
    const errors: string[] = [];

    for (const d of plan.days) {
      for (const ex of d.exercises) {
        if (idMap.has(ex.name)) continue;
        try {
          const id = await resolveActivityId(ex.name, ex.source, ex.searchFallbacks);
          idMap.set(ex.name, id);
          lines.push(`  ✓ "${ex.name}" → ${id}`);
        } catch (e) {
          errors.push(`  ✗ "${ex.name}": ${(e as Error).message}`);
          idMap.set(ex.name, -1);
        }
      }
    }

    if (errors.length > 0) {
      return {
        content: [
          {
            type: "text",
            text:
              lines.join("\n") +
              "\n\nFailed to resolve:\n" +
              errors.join("\n") +
              "\n\nFix these exercises before applying.",
          },
        ],
      };
    }

    const days: ApiDay[] = plan.days.map((dayDef, idx) => ({
      id: idx + 1,
      names: [{ lang: "fr", value: dayDef.name }],
      exercises: dayDef.exercises.map((ex) =>
        buildApiExercise(idMap.get(ex.name)!, ex.name, normaliseSets(ex.sets), ex.note, ex.intensityLevel)
      ),
    }));

    const payload = {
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
      total_duration: 0,
      repetitions: plan.repetitions,
      rest: "",
      sets: Array(10).fill(0),
      has_weights: false,
      days,
      is_circuit_training: 0,
      privacy_setting: 0,
    };

    if (dry_run) {
      lines.push("\n[DRY RUN] First 2 exercises of day 1:");
      lines.push(JSON.stringify(payload.days[0]?.exercises?.slice(0, 2), null, 2));
      lines.push("\nNot saved — set dry_run: false to apply.");
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }

    await savePlan(payload);
    lines.push(
      "\n✓ Saved!",
      "https://fitnesspark-montreuil.virtuagym.com/user/morgancebe-19ad5029/exercise/trainingplan"
    );
    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

// ─── confirm_mapping ─────────────────────────────────────────────────────────

server.registerTool(
  "confirm_mapping",
  {
    description:
      "Save a confirmed alias → activity_id mapping. Call this after the user validates a search result. The alias (what the user called the exercise) will resolve to the given activity_id in all future lookups.",
    inputSchema: z.object({
      alias: z.string().describe("How the user refers to this exercise (any language, natural phrasing)"),
      activity_id: z.number().int().describe("VirtuaGym activity_id confirmed by the user"),
      vg_name: z.string().describe("Exact VirtuaGym name (from search results)"),
      source: z.enum(["custom", "standard"]).describe("Exercise origin in VirtuaGym"),
    }),
  },
  async ({ alias, activity_id, vg_name, source }) => {
    const mapping = confirmMapping(alias, activity_id, vg_name, source);
    return {
      content: [
        {
          type: "text",
          text: `✓ Mapping saved:\n  "${mapping.alias}" → ${mapping.activity_id} ("${mapping.vg_name}")`,
        },
      ],
    };
  }
);

// ─── lookup_alias ─────────────────────────────────────────────────────────────

server.registerTool(
  "lookup_alias",
  {
    description:
      "Look up an exercise name: checks user-confirmed mappings first, then the local cache. Returns the activity_id if found, or nothing if unknown (→ use search_live to discover it).",
    inputSchema: z.object({
      name: z.string().describe("Exercise name to look up (any phrasing)"),
    }),
  },
  async ({ name }) => {
    const hit = lookupAlias(name);
    if (!hit) {
      return {
        content: [
          {
            type: "text",
            text: `"${name}" not found in mappings or cache.\nTry search_live with different terms, then confirm_mapping once you find it.`,
          },
        ],
      };
    }
    const source = hit.confirmed_at === "cache" ? "cache" : "user-confirmed";
    return {
      content: [
        {
          type: "text",
          text: `Found (${source}):\n  activity_id: ${hit.activity_id}\n  vg_name: "${hit.vg_name}"\n  source: ${hit.source}`,
        },
      ],
    };
  }
);

// ─── list_mappings ────────────────────────────────────────────────────────────

server.registerTool(
  "list_mappings",
  {
    description: "List all user-confirmed alias mappings.",
    inputSchema: z.object({
      filter: z.string().optional().describe("Optional substring filter on alias or vg_name"),
    }),
  },
  async ({ filter }) => {
    let mappings = listMappings();
    if (filter) {
      const q = filter.toLowerCase();
      mappings = mappings.filter(
        (m) => m.alias.includes(q) || m.vg_name.toLowerCase().includes(q)
      );
    }
    if (mappings.length === 0) {
      return {
        content: [{ type: "text", text: filter ? `No mappings matching "${filter}"` : "No mappings saved yet." }],
      };
    }
    const rows = mappings
      .map((m) => `${m.activity_id}\t${m.source.padEnd(8)}\t${m.alias}  →  ${m.vg_name}`)
      .join("\n");
    return {
      content: [{ type: "text", text: `${mappings.length} mapping(s):\n\nid\t\tsource\t\talias → vg_name\n${"-".repeat(70)}\n${rows}` }],
    };
  }
);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function filterDays(plan: TrainingPlanDef, day: string): TrainingPlanDef {
  if (day === "all") return plan;
  const prefix = { A: "Séance A", B: "Séance B", C: "Séance C" }[day.toUpperCase()];
  return { ...plan, days: plan.days.filter((d) => d.name.startsWith(prefix!)) };
}

function countExos(plan: TrainingPlanDef): number {
  return plan.days.reduce((n, d) => n + d.exercises.length, 0);
}

function normaliseSets(sets: SetDef[]) {
  return sets.map((s) =>
    "duration" in s ? { duration: s.duration, rest: s.rest } : { reps: s.reps, rest: s.rest }
  );
}

// ─── Start ────────────────────────────────────────────────────────────────────

await server.connect(new StdioServerTransport());
