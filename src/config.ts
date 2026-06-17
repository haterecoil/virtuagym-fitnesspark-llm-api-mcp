/**
 * config.ts — Runtime configuration from environment variables.
 *
 * Required:
 *   VIRTUAGYM_USERNAME   your username slug, from your profile URL: /user/<this>
 *
 * Auth (one of):
 *   VIRTUAGYM_BASE_URL   full URL of your club, e.g. https://mygym.virtuagym.com
 *   VIRTUAGYM_CLUB       club subdomain shorthand, e.g. "fitnesspark-montreuil"
 *                        → resolves to https://fitnesspark-montreuil.virtuagym.com
 *
 * VIRTUAGYM_BASE_URL takes precedence over VIRTUAGYM_CLUB when both are set.
 */

export interface VirtuaGymConfig {
  username: string;   // slug from profile URL
  baseUrl: string;    // https://yourclub.virtuagym.com (no trailing slash)
  userPath: string;   // /user/<username>
}

function require(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export function loadConfig(): VirtuaGymConfig {
  const username = require("VIRTUAGYM_USERNAME");

  let baseUrl = process.env["VIRTUAGYM_BASE_URL"]?.replace(/\/$/, "");
  if (!baseUrl) {
    const club = process.env["VIRTUAGYM_CLUB"];
    if (!club) throw new Error("Set VIRTUAGYM_BASE_URL or VIRTUAGYM_CLUB");
    baseUrl = `https://${club}.virtuagym.com`;
  }

  return {
    username,
    baseUrl,
    userPath: `/user/${username}`,
  };
}

// Singleton — loaded once at startup
let _config: VirtuaGymConfig | null = null;
export function getConfig(): VirtuaGymConfig {
  if (!_config) _config = loadConfig();
  return _config;
}
