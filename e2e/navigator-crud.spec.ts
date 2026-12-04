import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// N6: one program's whole life as a navigator would run it. Opt-in only (E2E_NAVIGATOR=1), never in the
// default smoke. Production and previews share ONE database: nothing is deleted, every test row is named
// "E2E – <timestamp>" and ends retired (program) / rejected (report), even when a step fails.
const enabled = process.env.E2E_NAVIGATOR === "1";
const navigatorEmail = process.env.E2E_CLERK_NAVIGATOR_EMAIL;

const PACIFIC_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "short",
  day: "numeric",
});
const PACIFIC_YEAR = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric" });

// Calls one tool on the real MCP server over stdio, as Claude Desktop does. It reads the shared database.
async function mcp(tool: string, args: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const root = process.cwd();
  const env = Object.fromEntries(Object.entries(process.env).filter((e): e is [string, string] => e[1] !== undefined));
  const transport = new StdioClientTransport({
    command: path.join(root, "node_modules/.bin/tsx"),
    args: ["--tsconfig", path.join(root, "tsconfig.json"), path.join(root, "mcp/index.ts")],
    env,
    stderr: "pipe",
  });
  const client = new Client({ name: "reroute-e2e", version: "0.0.0" });
  await client.connect(transport);
  try {
    const result = await client.callTool({ name: tool, arguments: args });
    const first = (result.content as { type: string; text: string }[])[0];
    return JSON.parse(first.text) as Record<string, unknown>;
  } finally {
    await client.close();
  }
}

// The navigator's row for a program, found by its Edit link (pending-report rows also show the name).
const programRow = (page: Page, name: string) =>
  page.locator("li").filter({ has: page.getByRole("link", { name: `Edit ${name}`, exact: true }) });

const banner = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text, visible: true });

// Next 16 (Cache Components) keeps up to 3 earlier routes in the DOM, hidden with <Activity>, so a form field
// label can match a hidden copy from a previous page. Form fields are always taken from the visible page.
const field = (page: Page, label: string) => page.getByLabel(label).filter({ visible: true });

test("navigator CRUD end to end: create → edit → confirm → report → reject → retire → hidden", async ({ browser }) => {
  test.skip(!enabled, "E2E_NAVIGATOR not set; navigator CRUD e2e skipped");
  // Enabled but no navigator user must fail loudly, never pass by skipping.
  expect(navigatorEmail, "E2E_CLERK_NAVIGATOR_EMAIL is not set").toBeTruthy();
  test.setTimeout(300_000);

  const { baseURL, extraHTTPHeaders } = test.info().project.use;
  const newContext = () => browser.newContext({ baseURL, extraHTTPHeaders });

  const stamp = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const name = `E2E – ${stamp}`;
  const edited = `${name} (edited)`;
  const today = PACIFIC_DAY.format(new Date());

  // What exists so far, so cleanup knows what to retire/reject if a step fails.
  const state = { id: null as string | null, currentName: name, retired: false, reported: false, rejected: false };

  const navContext: BrowserContext = await newContext();
  const nav = await navContext.newPage();
  const publicContext: BrowserContext = await newContext(); // fresh browser: no Clerk session, no report cookie
  const pub = await publicContext.newPage();
  // Fail a stuck step in 20 s, so the finally block still has time to retire and reject.
  for (const page of [nav, pub]) page.setDefaultTimeout(20_000);

  try {
    await test.step("navigator signs in", async () => {
      await nav.goto("/navigator");
      await clerk.signIn({ page: nav, emailAddress: navigatorEmail! });
      await nav.goto("/navigator");
      await expect(nav.getByRole("heading", { name: "Pending reports" })).toBeVisible({ timeout: 30_000 });
    });

    await test.step("1. create the program", async () => {
      await nav.goto("/navigator/programs/new");
      await field(nav, "Program name").fill(name);
      await field(nav, "Organization running it").fill("E2E test org");
      await field(nav, "Area").fill("E2E");
      await field(nav, "How does it pay?").selectOption("hourly");
      await field(nav, "Pay amount (dollars)").fill("20");
      await nav.getByRole("button", { name: "Add program" }).click();
      await expect(banner(nav, "Program added.")).toBeVisible();
      const row = programRow(nav, name);
      await expect(row).toContainText("Not confirmed yet");
      const href = await row.getByRole("link", { name: `Edit ${name}`, exact: true }).getAttribute("href");
      state.id = href?.match(/\/navigator\/programs\/([^/]+)\/edit$/)?.[1] ?? null;
      expect(state.id, "new program id from the Edit link").toBeTruthy();
      console.log(`[e2e] created ${state.id} ("${name}")`);
    });

    await test.step("2. edit name and pay", async () => {
      // A fresh page load, not a <Link> click: no hidden copy of the Add form is left in the DOM.
      await nav.goto(`/navigator/programs/${state.id}/edit`);
      await field(nav, "Program name").fill(edited);
      await field(nav, "Pay amount (dollars)").fill("22");
      await nav.getByRole("button", { name: "Save changes" }).click();
      await expect(banner(nav, "Program saved.")).toBeVisible();
      state.currentName = edited;
      await nav.goto("/navigator");
      await expect(programRow(nav, edited)).toContainText("$22/hr");
    });

    await test.step("3. it shows on /programs", async () => {
      await pub.goto("/programs");
      const card = pub.locator("article").filter({ has: pub.getByRole("link", { name: edited, exact: true }) });
      await expect(card).toBeVisible({ timeout: 30_000 });
      await expect(card).toContainText("$22/hr");
      await expect(card).toContainText("Not enough reports yet");
    });

    await test.step("4. confirm", async () => {
      await nav.goto("/navigator");
      await programRow(nav, edited).getByRole("button", { name: `Confirm ${edited}`, exact: true }).click();
      await expect(banner(nav, "Program confirmed.")).toBeVisible();
      await expect(programRow(nav, edited)).toContainText(`Confirmed ${today}`);
      await pub.goto(`/programs/${state.id}`);
      await expect(pub.getByText(`Confirmed ${today}`)).toBeVisible({ timeout: 30_000 });
    });

    await test.step("5. a public report lands as pending and doesn't count", async () => {
      await pub.getByRole("button", { name: "Share what happened" }).click();
      await field(pub, "Month").selectOption("01");
      await field(pub, "Year").selectOption(PACIFIC_YEAR.format(new Date()));
      await field(pub, "Yes").check();
      await pub.getByRole("button", { name: "Send report" }).click();
      await expect(pub.getByRole("status").filter({ hasText: "waiting for review" })).toBeVisible();
      state.reported = true;
      await pub.reload();
      await expect(pub.getByText(/Not enough reports yet/)).toBeVisible({ timeout: 30_000 });
    });

    await test.step("6. navigator rejects it", async () => {
      await nav.goto("/navigator");
      // A report row shows "Sent <date>" (program rows don't), and keeps it after Reject… swaps in the reason form.
      const pending = nav.locator("li").filter({ hasText: edited }).filter({ hasText: /Sent / });
      await expect(pending).toHaveCount(1);
      await pending.getByRole("button", { name: `Reject… report for ${edited}`, exact: true }).click();
      await pending.getByLabel("Reason (optional)").fill("E2E test");
      await pending.getByRole("button", { name: "Reject report" }).click();
      await expect(banner(nav, "Report rejected.")).toBeVisible();
      state.rejected = true;
      await expect(nav.getByRole("button", { name: `Reject… report for ${edited}`, exact: true })).toHaveCount(0);
    });

    await test.step("7. before retiring: visible on /programs, /compare and MCP", async () => {
      await pub.goto(`/compare?ids=${state.id},prog-cashout-crew`);
      await expect(pub.getByRole("heading", { name: edited })).toBeVisible({ timeout: 30_000 });
      await expect(pub.getByRole("heading", { name: "CashOut Crew" })).toBeVisible();

      const list = await mcp("list_programs");
      expect((list.programs as { id: string }[]).some((p) => p.id === state.id), "MCP list_programs has it").toBe(true);
      const one = await mcp("get_program", { id: state.id });
      expect(one.found, "MCP get_program finds it").toBe(true);
    });

    await test.step("8. retire", async () => {
      await nav.goto("/navigator");
      await programRow(nav, edited).getByRole("button", { name: `Retire ${edited}`, exact: true }).click();
      await expect(banner(nav, "Program retired.")).toBeVisible();
      state.retired = true;
      await expect(programRow(nav, edited)).toContainText("(retired)");
    });

    await test.step("9. hidden from /programs, its page, /compare and MCP", async () => {
      await pub.goto("/programs");
      await expect(pub.getByRole("link", { name: "CashOut Crew", exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(pub.getByRole("link", { name: edited, exact: true })).toHaveCount(0);

      await pub.goto(`/programs/${state.id}`);
      await expect(pub.getByRole("heading", { name: "Program not found" })).toBeVisible({ timeout: 30_000 });

      await pub.goto(`/compare?ids=${state.id},prog-cashout-crew`);
      await expect(pub.getByText("1 program couldn't be found and was removed.")).toBeVisible({ timeout: 30_000 });
      await expect(pub.getByText("Pick 2 or 3 programs to compare.")).toBeVisible();

      const list = await mcp("list_programs");
      expect((list.programs as { id: string }[]).some((p) => p.id === state.id), "MCP list_programs omits it").toBe(false);
      const one = await mcp("get_program", { id: state.id });
      expect(one.found, "MCP get_program hides it").toBe(false);
    });
  } finally {
    // Cleanup through the navigator UI only (never delete): retire the program and reject the report if a step failed.
    if (state.id && (!state.retired || (state.reported && !state.rejected))) {
      try {
        await nav.goto("/navigator");
        if (state.reported && !state.rejected) {
          const reject = nav.getByRole("button", { name: `Reject… report for ${state.currentName}`, exact: true });
          if ((await reject.count()) > 0) {
            await reject.first().click();
            await field(nav, "Reason (optional)").first().fill("E2E test (cleanup)");
            await nav.getByRole("button", { name: "Reject report" }).first().click();
            await expect(banner(nav, "Report rejected.")).toBeVisible();
          }
        }
        if (!state.retired) {
          await nav.goto("/navigator");
          await programRow(nav, state.currentName)
            .getByRole("button", { name: `Retire ${state.currentName}`, exact: true })
            .click();
          await expect(banner(nav, "Program retired.")).toBeVisible();
        }
      } catch {
        console.error(`[e2e] CLEANUP FAILED: retire program ${state.id} ("${state.currentName}") by hand on /navigator.`);
      }
    }
    await navContext.close();
    await publicContext.close();
  }
});
