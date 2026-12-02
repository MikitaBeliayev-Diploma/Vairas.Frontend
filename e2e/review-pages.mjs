// Visual review of the pages added in rounds 13–14, against the running local stack and the dev server.
// Not part of the e2e suite: it takes screenshots for a human to look at and lists what went wrong on each page.
// Usage: node e2e/review-pages.mjs  (writes test-results/review-*.png and prints one line per step)
import fs from 'node:fs/promises';
import { chromium } from 'playwright-core';

const baseURL = process.env.LIVE_URL ?? 'https://localhost:4200';
const state = JSON.parse(
  await fs.readFile(
    new URL('../../Backend/local/.state/scenario-state.json', import.meta.url),
    'utf8',
  ),
);
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge',
  headless: true,
});
await fs.mkdir('test-results', { recursive: true });
const problems = [];

async function session(role) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const seen = [];
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 400)
      seen.push(r.status() + ' ' + r.request().method() + ' ' + new URL(r.url()).pathname);
  });
  page.on('pageerror', (e) => seen.push('script error: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') seen.push('console: ' + m.text().slice(0, 200));
  });
  await page.goto(baseURL + '/login');
  const { email, password } = state[role + ':credentials'];
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/dashboard$/, { timeout: 30000, waitUntil: 'commit' });
  return { page, seen, context };
}
async function open(page, path) {
  await page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate', { state: null }));
  }, path);
  await page.waitForURL((url) => url.pathname === path.split('?')[0], { timeout: 30000 });
  await page.waitForLoadState('networkidle');
}
async function step(name, s, action) {
  s.seen.length = 0;
  try {
    await action();
    await s.page.waitForLoadState('networkidle');
  } catch (error) {
    problems.push(name + ': ' + String(error.message).split('\n')[0]);
  }
  const banners = await s.page
    .locator('main .feedback.error, main [role="alert"]')
    .allTextContents();
  await s.page.screenshot({ path: 'test-results/review-' + name + '.png', fullPage: true });
  const note = [...s.seen, ...banners.filter((b) => b.trim()).map((b) => 'banner: ' + b.trim())];
  console.log(
    (note.length ? 'NOTE ' : 'OK   ') + name + (note.length ? ' -- ' + note.join(' | ') : ''),
  );
}

const admin = await session('administrator');
const a = admin.page;

await step('notifications', admin, async () => {
  await open(a, '/admin/notifications');
  await a.getByRole('heading', { name: 'Texts in use' }).waitFor();
  await a.getByRole('heading', { name: 'Delivery' }).waitFor();
});
await step('notifications-edit-teacher', admin, async () => {
  await a
    .getByRole('button', { name: /instructors/ })
    .first()
    .click();
  await a.getByLabel('Subject').waitFor();
});
await step('audit', admin, async () => {
  await a
    .getByRole('button', { name: 'Cancel' })
    .click()
    .catch(() => {});
  await open(a, '/admin/audit');
  await a.getByRole('heading', { name: 'Assistant audit' }).waitFor();
});
await step('audit-filter-details', admin, async () => {
  await a.getByLabel('Outcome').selectOption('Rejected');
  await a.waitForLoadState('networkidle');
  const details = a.getByRole('button', { name: 'Details' }).first();
  if (await details.count()) await details.click();
});
await step('rules-scope', admin, async () => {
  await open(a, '/admin/rules');
  await a.getByLabel('Applies to').selectOption('Vehicle');
});
await step('enrollments-identity-hold', admin, async () => {
  await open(a, '/admin/enrollments');
  await a.locator('select[aria-label^="Identity hold"]').first().waitFor();
});
await step('planning-programme', admin, async () => {
  await open(a, '/planning');
  await a.getByLabel('Programme version').waitFor();
});
await step('schedule', admin, async () => {
  await open(a, '/schedule');
  await a.getByRole('heading', { name: 'Schedule' }).first().waitFor();
});
await step('schedule-history', admin, async () => {
  const history = a.getByRole('button', { name: 'History' }).first();
  if (!(await history.count()))
    throw new Error('no lesson with a History button in the visible range');
  await history.click();
  await a.getByText('Earlier states of the lesson').waitFor();
});
await step('booking-theory-reason', admin, async () => {
  await a.keyboard.press('Escape');
  const book = a.getByRole('button', { name: /Book/ }).first();
  await book.click();
  const theory = a
    .getByRole('radio', { name: /Theory/ })
    .or(a.getByRole('button', { name: /^Theory/ }))
    .first();
  await theory.click();
  await a.locator('#booking-reason').waitFor();
});

const teacher = await session('teacher');
await step('teacher-training', teacher, async () => {
  await open(teacher.page, '/training');
  await teacher.page.waitForLoadState('networkidle');
});

console.log(
  '\n' +
    (problems.length
      ? 'STEPS THAT DID NOT COMPLETE:\n' + problems.join('\n')
      : 'All steps completed.'),
);
await browser.close();
