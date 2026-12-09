import assert from 'node:assert/strict';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const CHECKS = [{ title: 'The home page loads', run: checkHomePage }];

async function checkHomePage(page) {
  const response = await page.goto('/');
  assert.equal(response.status(), 200);
}

// ---- Helpers ----

const CHECK_TIMEOUT_MS = Number(process.env.CHECK_TIMEOUT_MS ?? 60_000);
const PROOF_DIR = fileURLToPath(new URL('./proof/', import.meta.url));

async function runChecks() {
  const baseURL = process.env.BASE_URL;
  assert.ok(baseURL, 'Set BASE_URL to the running app, for example BASE_URL=http://localhost:5399');
  assert.ok(CHECKS.length > 0, 'CHECKS is empty, so this run would prove nothing');

  await rm(PROOF_DIR, { recursive: true, force: true });
  await mkdir(PROOF_DIR, { recursive: true });

  const browser = await chromium.launch();
  const lines = [];
  let failureCount = 0;
  try {
    for (const [index, check] of CHECKS.entries()) {
      const context = await browser.newContext({ baseURL });
      const failure = await findFailure({ context, check, screenshotName: `${index + 1}.png` });
      await context.close();
      if (failure) {
        failureCount += 1;
      }
      const line = failure
        ? `FAIL ${index + 1}. ${check.title}\n     ${failure}`
        : `PASS ${index + 1}. ${check.title}`;
      console.log(line);
      lines.push(line);
    }
  } finally {
    await browser.close();
  }

  const summary = `${CHECKS.length - failureCount}/${CHECKS.length} checks passed`;
  console.log(summary);
  await writeFile(`${PROOF_DIR}results.txt`, `${[...lines, summary].join('\n')}\n`);
  process.exitCode = failureCount > 0 ? 1 : 0;
}

async function findFailure(options) {
  const problems = [];
  options.context.on('weberror', (webError) => {
    problems.push(`Uncaught error in the page: ${webError.error().message}`);
  });
  const page = await options.context.newPage();
  try {
    await Promise.race([options.check.run(page), refuseAfterTimeout()]);
  } catch (error) {
    problems.push(String(error?.message || error || 'Threw without saying why'));
  }
  try {
    await page.screenshot({ path: `${PROOF_DIR}${options.screenshotName}`, fullPage: true });
  } catch (error) {
    problems.push(`No screenshot: ${error.message}`);
  }
  return problems.join('\n     ');
}

async function refuseAfterTimeout() {
  await wait(CHECK_TIMEOUT_MS, undefined, { ref: false });
  throw new Error(`Still running after ${CHECK_TIMEOUT_MS / 1000} seconds`);
}

await runChecks();
