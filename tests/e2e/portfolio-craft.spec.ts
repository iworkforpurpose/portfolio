import { expect, test } from '@playwright/test';

test('mobile voice bench keeps the cause, outcome and decision together', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const rocker = page.getByRole('switch', { name: /Build Break/i });
  const readout = page.locator('[data-mode-readout]');
  const decision = page.locator('[data-bench-decision]');
  await expect(page.locator('#v3-crt')).toHaveAttribute('data-crt-channel', 'voice');
  await expect(readout).toContainText('reply continues');
  for (const target of [rocker, readout, decision, page.locator('.crt-scene--voice')]) {
    await expect(target).toBeInViewport({ ratio: 1 });
  }
  await rocker.press('Space');
  await expect(readout).toContainText('agent stops');
  await expect(decision).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.crt-scene--voice .crt-break-only').last()).toBeVisible();
  await expect(decision).toHaveAttribute('href', '/work/conversational-ai/#voice-decision');
  await rocker.press('Space');
  await expect(readout).toContainText('reply continues');
  await expect(page.locator('.crt-scene--voice .crt-break-only').last()).toBeHidden();
});

test('work probes change the visible evidence and hand off to the matching decision', async ({
  page,
}) => {
  await page.goto('/#work');
  const probes = page.getByRole('group', { name: 'Conversational system layers' });
  await probes.getByRole('button', { name: /Retrieval/ }).click();
  await expect(page.getByRole('img', { name: /retrieval branch/i })).toBeVisible();
  await expect(page.getByRole('img', { name: /backchannel haan cue/i })).toBeHidden();
  await probes.getByRole('button', { name: /Authority/ }).click();
  await expect(page.getByRole('img', { name: /authorization gate/i })).toBeVisible();
  await probes.getByRole('button', { name: /Turn-Taking/ }).click();
  await page.getByRole('link', { name: 'Read case study' }).click();
  await expect(page.getByRole('heading', { name: 'The turn-taking decision' })).toBeVisible();
  await page.getByRole('link', { name: /Tradeoffs & architecture/ }).click();
  await expect(page.getByRole('link', { name: /Tradeoffs & architecture/ })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/#work$/);
  await expect(probes.getByRole('button', { name: /Turn-Taking/ })).toBeVisible();
});

test('static browsing exposes the project notes without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/#work');
  await page.getByText('Read all three voice failure notes').click();
  await expect(
    page
      .locator('.voice-failure-notes')
      .getByText(/Triggering semantic retrieval for every routine question/),
  ).toBeVisible();
  await context.close();
});

test('touch users can reverse the bench and reach Lab controls immediately', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  const rocker = page.getByRole('switch', { name: /Build Break/i });
  await rocker.tap();
  await expect(page.locator('[data-mode-readout]')).toContainText('agent stops');
  await rocker.tap();
  await expect(page.locator('[data-mode-readout]')).toContainText('reply continues');
  await expect(page.locator('.crt-scene--voice .crt-break-only').last()).toBeHidden();

  await page.goto('/lab/');
  await expect(page.locator('[data-arch-module]').first()).toBeInViewport({ ratio: 1 });
  await context.close();
});

test('chapter location follows native anchors on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/conversational-ai/');
  const tradeoffs = page.getByRole('link', { name: /Tradeoffs & architecture/ });
  await tradeoffs.click();
  await expect(tradeoffs).toHaveAttribute('aria-current', 'location');
  await expect(page).toHaveURL(/#tradeoffs-and-architecture$/);
});

test('rapid bench reversals cancel the previous trace and keep the latest outcome', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const rocker = page.getByRole('switch', { name: /Build Break/i });
  await expect(rocker).toBeEnabled();
  const states = await rocker.evaluate((node: HTMLButtonElement) => {
    node.click();
    const previous = document.getAnimations().find((animation) => animation.id === 'errata-trace');
    node.click();
    return {
      previous: previous?.playState,
      activeTraces: document.getAnimations().filter((animation) => animation.id === 'errata-trace')
        .length,
    };
  });
  expect(states).toEqual({ previous: 'idle', activeTraces: 1 });
  await expect(rocker).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('[data-mode-readout]')).toContainText('reply continues');
});

test('the three Labs retain their static readouts, explanations and navigation', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const { route, readout, heading } of [
    {
      route: 'action-authority',
      readout: '[data-lab-status]',
      heading: 'Safe write path checklist',
    },
    {
      route: 'turn-detection',
      readout: '[data-turn-summary]',
      heading: 'Endpointing delay is only stage one',
    },
    {
      route: 'evidence-extraction',
      readout: '[data-evidence-summary]',
      heading: /unknown.*beats guessing/i,
    },
  ]) {
    await page.goto(`/lab/${route}/`);
    await expect(page.locator(readout)).toBeVisible();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Lab instruments' }).getByRole('link'),
    ).toHaveCount(4);
  }
  await context.close();
});
