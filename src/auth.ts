/**
 * auth.ts — Session management for VirtuaGym.
 *
 * Flow:
 *   1. Load cached session from disk (~/.config/virtuagym-mcp/<club>.json)
 *   2. If missing or expired → login(email, password) → save session
 *   3. On 302/401 in any request → refresh session → retry once
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { getConfig } from "./config.ts";

const SESSION_DIR = join(
  process.env.HOME ?? "~",
  ".config",
  "virtuagym-mcp"
);

function sessionPath(): string {
  // Use hostname as session key (works with VIRTUAGYM_BASE_URL or VIRTUAGYM_CLUB)
  const host = new URL(getConfig().baseUrl).hostname.replace(/\./g, "_");
  return join(SESSION_DIR, `${host}.json`);
}

interface Session {
  cookies: Record<string, string>;
  saved_at: string;
}

export function loadSession(): Record<string, string> | null {
  const p = sessionPath();
  if (!existsSync(p)) return null;
  try {
    const s: Session = JSON.parse(readFileSync(p, "utf8"));
    // Treat sessions older than 7 days as expired
    const age = Date.now() - new Date(s.saved_at).getTime();
    if (age > 7 * 24 * 3600 * 1000) return null;
    return s.cookies;
  } catch {
    return null;
  }
}

export function saveSession(cookies: Record<string, string>) {
  mkdirSync(SESSION_DIR, { recursive: true });
  const s: Session = { cookies, saved_at: new Date().toISOString() };
  writeFileSync(sessionPath(), JSON.stringify(s, null, 2));
}

export function clearSession() {
  const p = sessionPath();
  if (existsSync(p)) {
    writeFileSync(p, JSON.stringify({ cookies: {}, saved_at: new Date(0).toISOString() }, null, 2));
  }
}

function cookieString(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

/**
 * Get current session cookies.
 * Throws a clear error if no session — user must run `setup` first.
 */
export async function getSessionCookies(): Promise<string> {
  const cookies = loadSession();
  if (!cookies) {
    throw new Error(
      "No VirtuaGym session found.\nRun setup first: bun run src/setup.ts"
    );
  }
  return cookieString(cookies);
}

/** Check if a response indicates session expiry (302 → /login). */
export function isSessionExpired(res: Response): boolean {
  if (res.status === 302 || res.status === 401) {
    const loc = res.headers.get("location") ?? "";
    return loc.includes("/login") || res.status === 401;
  }
  return false;
}
