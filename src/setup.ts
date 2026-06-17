#!/usr/bin/env bun
/**
 * setup.ts — One-time authentication setup.
 *
 * Opens a browser window so the user can log in to VirtuaGym manually.
 * Captures session cookies on successful login and saves them locally.
 *
 * Usage: bun run src/setup.ts
 *   or   bunx virtuagym-mcp setup
 */

import { chromium } from "playwright";
import { saveSession } from "./auth.ts";
import { getConfig } from "./config.ts";

async function setup() {
  const { baseUrl } = getConfig();
  const loginUrl = `${baseUrl}/login`;
  const host = new URL(baseUrl).hostname;

  console.log(`\nOpening browser for ${host}...`);
  console.log("Log in to VirtuaGym, then come back here.\n");

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(loginUrl);

  // Wait until the user is redirected away from /login (= successful login)
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
    timeout: 5 * 60 * 1000, // 5 min for the user to log in
  });

  // Capture cookies
  const raw = await context.cookies();
  const cookies: Record<string, string> = {};
  for (const c of raw) {
    if (c.domain.includes("virtuagym.com") || c.domain.includes(club)) {
      cookies[c.name] = c.value;
    }
  }

  await browser.close();
  saveSession(cookies);

  console.log(`\n✓ Logged in! Session saved for ${host}.`);
  console.log("You can now start the MCP server.\n");
}

setup().catch((e) => {
  console.error("\n✗", e.message);
  process.exit(1);
});
