# virtuagym-mcp

Unofficial [Model Context Protocol](https://modelcontextprotocol.io) server for [VirtuaGym](https://virtuagym.com).

Lets you manage your VirtuaGym training plans through Claude using natural language — search exercises, build plans, push them to your account.

> **Note:** This uses VirtuaGym's internal API, reverse-engineered from the web app. It is not an official integration. We've notified VirtuaGym and hope they will provide a proper public API in the future.

---

## Prerequisites

- [Bun](https://bun.sh) v1.0+
- A VirtuaGym account (via your gym's club page)
- [Claude Desktop](https://claude.ai/download) or Claude Code

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/your-org/virtuagym-mcp
cd virtuagym-mcp
bun install
bunx playwright install chromium
```

### 2. Configure

Copy the example env file and fill in your details:

```bash
cp env.example .env
```

```env
# Your club's VirtuaGym URL — find it by logging into your gym's VirtuaGym page
VIRTUAGYM_BASE_URL=https://yourclub.virtuagym.com

# Your username slug — from your profile URL: /user/<this part>
# e.g. https://yourclub.virtuagym.com/user/johndoe-a1b2c3d4 → johndoe-a1b2c3d4
VIRTUAGYM_USERNAME=yourslug-xxxxxxxx
```

### 3. Authenticate (once)

```bash
bun run setup
```

A browser window will open. Log in to VirtuaGym normally, then come back — the session is saved automatically. You won't need to do this again unless you log out or the session expires (~7 days).

### 4. Add to Claude

Add this to your `~/.claude.json` (Claude Code) or Claude Desktop MCP settings:

```json
{
  "mcpServers": {
    "virtuagym": {
      "type": "stdio",
      "command": "bun",
      "args": ["/absolute/path/to/virtuagym-mcp/src/mcp/server.ts"],
      "envFile": "/absolute/path/to/virtuagym-mcp/.env"
    }
  }
}
```

Restart Claude. You're done.

---

## Usage

Once connected, just talk to Claude:

```
"Search for lat pulldown exercises"
"Apply my shoulder program to VirtuaGym"
"What exercises do I have for chest?"
"Add a mapping: 'tirage vertical' → Lat pulldown narrow grip"
```

### Available MCP tools

| Tool | Description |
|---|---|
| `list_exercises` | Search the local activity cache by name |
| `search_live` | Search VirtuaGym live (for exercises not in cache) |
| `cache_status` | Show cache size and age |
| `apply_plan` | Push a typed training plan to VirtuaGym |
| `confirm_mapping` | Save an alias → activity_id mapping |
| `lookup_alias` | Look up an exercise name in mappings + cache |
| `list_mappings` | List all saved aliases |

---

## Writing a training plan

Plans are TypeScript files in `src/plans/`. See `src/plans/epaules.ts` for a complete example (a shoulder corrective program).

```ts
import type { TrainingPlanDef } from "../types.ts";

export const myPlan: TrainingPlanDef = {
  planId: "your-plan-id",   // from your VirtuaGym plan URL
  name: "My Plan",
  goalCode: 2,              // 1=lose weight 2=muscle 3=fitness 4=flexibility
  difficultyCode: 1,        // 1=beginner 2=intermediate 3=advanced
  daysPerWeek: 3,
  repetitions: 4,           // weeks
  days: [
    {
      name: "Day A",
      exercises: [
        {
          name: "Lat pulldown narrow grip",
          source: "standard",       // "standard" = VirtuaGym library
          sets: [
            { reps: 10, rest: 75 },
            { reps: 10, rest: 75 },
            { reps: 10, rest: 75 },
          ],
          intensityLevel: 3,        // 1=very light … 5=max
          note: "Neutral grip, pull to upper chest.",
        },
      ],
    },
  ],
};
```

Then push it:

```bash
bun run apply
# or for a dry run:
bun run apply:dry
```

---

## Activity cache

The repo ships with a pre-built cache of VirtuaGym's exercise library (`~5 000 exercises`). This means exercise name resolution works offline without hitting their API on every request.

To rebuild the cache (e.g. if VirtuaGym adds new exercises):

```bash
bun run cache
```

---

## Project structure

```
src/
  config.ts          env var loading
  auth.ts            session management
  api.ts             VirtuaGym HTTP client
  cache.ts           local activity cache reader
  mappings.ts        user alias store
  setup.ts           one-time browser auth
  types.ts           TypeScript types
  apply.ts           CLI: push a plan
  cache-activities.ts  CLI: rebuild activity cache
  mcp/
    server.ts        MCP server (entry point)
  plans/
    epaules.ts       example: shoulder corrective program
.cache/
  activities.json      pre-built exercise cache
  activities-meta.json cache metadata
```

---

## Disclaimer

This project is not affiliated with or endorsed by VirtuaGym. It uses internal web APIs that may change without notice. Use at your own risk.
