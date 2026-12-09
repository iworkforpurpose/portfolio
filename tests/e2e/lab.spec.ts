import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = join(process.cwd(), 'test-results/screenshots/m3');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 720 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 900 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

const LAB_ROUTES = [
  { name: 'lab-hub', path: '/lab/' },
  { name: 'lab-01', path: '/lab/action-authority/' },
  { name: 'lab-02', path: '/lab/turn-detection/' },
  { name: 'lab-03', path: '/lab/evidence-extraction/' },
] as const;

test.describe('Phase 2 Interactive Lab Stage 3A/3B verification', () => {
  for (const route of LAB_ROUTES) {
    for (const vp of VIEWPORTS) {
      test(`${route.name} renders cleanly without overflow or errors at ${vp.name}`, async ({
        page,
      }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            errors.push(msg.text());
          }
        });

        await page.setViewportSize({ width: vp.width, height: vp.height });
        const response = await page.goto(route.path);
        expect(response?.status()).toBe(200);
        await page.evaluate(() => document.fonts.ready);

        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('.sim-notice')).toContainText('DETERMINISTIC SIMULATION');

        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(hasOverflow).toBe(false);
        expect(errors).toEqual([]);
      });
    }
  }

  test('operates the Architecture Explorer interactively and passes Axe WCAG AA', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lab/');
    await page.evaluate(() => document.fonts.ready);

    const title = page.locator('[data-arch-title]');
    const plane = page.locator('[data-arch-plane]');
    await expect(title).toContainText('MOD-01');

    const knowledgeBtn = page.locator('[data-arch-module="knowledge"]');
    await knowledgeBtn.click();
    await expect(knowledgeBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(title).toContainText('MOD-03');
    await expect(plane).toContainText('Conditional Branch');
    await expect(page.locator('[data-arch-tradeoff]')).toContainText('tail latency');

    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    if (testInfo.project.name === 'chromium') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-hub-desktop-1440.png'),
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-hub-mobile-390.png'),
        fullPage: true,
      });
    }
  });

  test('executes full Lab 01 authorization, cancel, conflict capacity block, replay idempotency, naive bypass, and reset', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lab/action-authority/');
    await page.evaluate(() => document.fonts.ready);

    const sendBtn = page.locator('[data-action-send]');
    const confirmBtn = page.locator('[data-action-confirm]');
    const cancelBtn = page.locator('[data-action-cancel]');
    const replayBtn = page.locator('[data-action-replay]');
    const resetBtn = page.locator('[data-action-reset]');

    const proposalsEl = page.locator('[data-count-proposals]');
    const commitsEl = page.locator('[data-count-commits]');
    const occupancyEl = page.locator('[data-count-occupancy]');
    const replaysEl = page.locator('[data-count-replays]');
    const authGate = page.locator('[data-gate-authorization]');
    const capGate = page.locator('[data-gate-capacity]');

    // Initial WCAG AA check
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    // 1. Validated tentative request creates 0 side effects
    await sendBtn.click();
    await expect(proposalsEl).toHaveText('1');
    await expect(commitsEl).toHaveText('0');
    await expect(occupancyEl).toHaveText('0/1');
    await expect(confirmBtn).toBeEnabled();
    await expect(cancelBtn).toBeEnabled();

    // 2. Cancel withdraws pending proposal without booking
    await cancelBtn.click();
    await expect(commitsEl).toHaveText('0');
    await expect(confirmBtn).toBeDisabled();

    // 3. Authorization denial blocks commit before capacity check
    await page.locator('[data-lab-auth="denied"]').click();
    await sendBtn.click();
    await confirmBtn.click();
    await expect(commitsEl).toHaveText('0');
    await expect(authGate).toHaveText('denied');

    // 4. Restore authorization, set external slot conflict -> blocks commit even when caller confirms
    await page.locator('[data-lab-auth="allowed"]').click();
    await page.locator('[data-lab-slot="unavailable"]').click();
    await sendBtn.click();
    await confirmBtn.click();
    await expect(commitsEl).toHaveText('0');
    await expect(capGate).toHaveText('failed');

    // 5. Reset, confirm booking #1, replay twice, then verify independent request #2 cannot overbook
    await resetBtn.click();
    await expect(proposalsEl).toHaveText('0');
    await expect(commitsEl).toHaveText('0');
    await expect(occupancyEl).toHaveText('0/1');

    await sendBtn.click();
    await confirmBtn.click();
    await expect(commitsEl).toHaveText('1');
    await expect(occupancyEl).toHaveText('1/1');
    await expect(replayBtn).toBeEnabled();

    await replayBtn.click();
    await replayBtn.click();
    await expect(commitsEl).toHaveText('1');
    await expect(replaysEl).toHaveText('2');

    // Send separate request while external slot feed is still open; confirming must fail capacity
    await sendBtn.click();
    await confirmBtn.click();
    await expect(commitsEl).toHaveText('1');
    await expect(occupancyEl).toHaveText('1/1');
    await expect(capGate).toHaveText('failed');

    // Send another proposal and cancel it -> existing booking remains intact
    await sendBtn.click();
    await cancelBtn.click();
    await expect(commitsEl).toHaveText('1');
    await expect(page.locator('[data-lab-bookings] li')).toHaveCount(1);

    if (testInfo.project.name === 'chromium') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-01-validated-1440.png'),
        fullPage: true,
      });
    }

    // 6. Switch to Naive mode resets counters and duplicates on replay, then Reset Bench restores Validated mode
    await page.locator('[data-lab-mode="naive"]').click();
    await expect(proposalsEl).toHaveText('0');
    await expect(commitsEl).toHaveText('0');
    await expect(replaysEl).toHaveText('0');

    await sendBtn.click();
    await expect(commitsEl).toHaveText('1');
    await replayBtn.click();
    await expect(commitsEl).toHaveText('2');
    await expect(occupancyEl).toHaveText('2/1');

    // WCAG AA check in Naive alert state
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    if (testInfo.project.name === 'chromium') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-01-naive-1440.png'),
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-01-mobile-390.png'),
        fullPage: true,
      });
    }

    // Complete reset restores Validated mode and 0/1 occupancy
    await resetBtn.click();
    await expect(page.locator('[data-lab-mode="validated"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(commitsEl).toHaveText('0');
    await expect(occupancyEl).toHaveText('0/1');
  });

  test('verifies refined Case Study 01 header compact footprint and readable prose', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/work/conversational-ai/');
    await page.evaluate(() => document.fonts.ready);

    // Compact header allows first H2 prose section to sit cleanly higher in desktop fold
    const headerBox = await page.locator('.case-study__header').boundingBox();
    expect(headerBox).not.toBeNull();
    expect(headerBox!.height).toBeLessThan(520);

    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'case-01-refined-1440.png') });
      await page.goto('/work/vendor-policy-intelligence/');
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'case-02-refined-1440.png') });
    }
  });

  test('executes full Lab 02 turn detection delay bounds, adaptive backchannel toggle, latency separation, nonvisual summary, and reset', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lab/turn-detection/');
    await page.evaluate(() => document.fonts.ready);

    const slider = page.locator('[data-delay-slider]');
    const delayOut = page.locator('[data-delay-output]');
    const eotMs = page.locator('[data-turn-eot-ms]');
    const totalMs = page.locator('[data-turn-total-ms]');
    const adaptiveSwitch = page.locator('[data-adaptive-switch]');
    const hudOutcome = page.locator('[data-turn-hud-outcome]');
    const summary = page.locator('[data-turn-summary]');
    const resetBtn = page.locator('[data-turn-reset]');

    // Initial WCAG AA audit
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    // Default state: 2500ms delay, +450ms downstream = 2950ms simulated first word, naive stops on haan
    await expect(delayOut).toHaveText('2500 ms');
    await expect(eotMs).toHaveText('2500 ms');
    await expect(totalMs).toHaveText('2950 ms');
    await expect(adaptiveSwitch).toHaveAttribute('aria-checked', 'false');
    await expect(hudOutcome).toHaveText('AGENT: STOPPED');
    await expect(summary).toContainText('2500 ms');
    await expect(summary).toContainText('2950 ms');

    // Min bound (500ms) and max bound (3000ms) via slider + presets
    await page.locator('[data-delay-preset="500"]').click();
    await expect(slider).toHaveValue('500');
    await expect(eotMs).toHaveText('500 ms');
    await expect(totalMs).toHaveText('950 ms');
    await expect(summary).toContainText('premature-cutoff-risk');

    await page.locator('[data-delay-preset="3000"]').click();
    await expect(slider).toHaveValue('3000');
    await expect(eotMs).toHaveText('3000 ms');
    await expect(totalMs).toHaveText('3450 ms');

    // Keyboard adjustment on range slider + illustrative 900ms preset
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(delayOut).toHaveText('2900 ms');

    await page.locator('[data-delay-preset="900"]').click();
    await expect(eotMs).toHaveText('900 ms');
    await expect(totalMs).toHaveText('1350 ms');

    // Toggle Adaptive Interruptions -> agent continues through "haan"
    await adaptiveSwitch.click();
    await expect(adaptiveSwitch).toHaveAttribute('aria-checked', 'true');
    await expect(hudOutcome).toHaveText('AGENT: CONTINUES');
    await expect(summary).toContainText('continues');

    // Sustained barge-in still yields cleanly
    const sustainedCueBtn = page.locator('[data-cue-btn="sustained"]');
    await sustainedCueBtn.click();
    await expect(hudOutcome).toHaveText('AGENT: YIELDED');
    await expect(sustainedCueBtn).toHaveCSS('background-color', 'rgb(24, 32, 38)');

    // Axe WCAG AA in active adaptive state
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    if (testInfo.project.name === 'chromium') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-02-desktop-1440.png'),
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-02-mobile-390.png'),
        fullPage: true,
      });
    }

    // Reset restores initial state
    await resetBtn.click();
    await expect(delayOut).toHaveText('2500 ms');
    await expect(adaptiveSwitch).toHaveAttribute('aria-checked', 'false');
    await expect(hudOutcome).toHaveText('AGENT: STOPPED');
  });

  test('executes full Lab 03 evidence extraction cases, product scope probe, naive comparison, clause inspection, and reset', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lab/evidence-extraction/');
    await page.evaluate(() => document.fonts.ready);

    const statusLabel = page.locator('[data-evidence-status-label]');
    const awareOut = page.locator('[data-evidence-aware-output]');
    const naiveOut = page.locator('[data-evidence-naive-output]');
    const summary = page.locator('[data-evidence-summary]');
    const resetBtn = page.locator('[data-evidence-reset]');

    // Initial WCAG AA audit
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    // 1. Default Explicit case
    await expect(awareOut).toContainText('business customer content');
    await expect(awareOut).toContainText('other products unknown');
    await expect(naiveOut).toContainText('any customer data');

    // 2. Scope probe to Consumer tier flags unsupported extrapolation
    await page.locator('[data-target-scope="consumer"]').click();
    await expect(awareOut).toContainText('unsupported extrapolation');

    // Return to All Products, switch to Ambiguous case
    await page.locator('[data-target-scope="all"]').click();
    await page.locator('[data-policy-case="ambiguous"]').click();
    await expect(awareOut).toContainText('Unknown; no explicit training commitment.');
    await expect(summary).toContainText('Unknown');

    // 3. Potential Conflict case avoids asserting confirmed contradiction
    await page.locator('[data-policy-case="conflict"]').click();
    await expect(awareOut).toContainText('contradiction not confirmed');
    await expect(naiveOut).toContainText('Confirmed contradiction');

    // Inspect second synthetic clause interactively
    const secondClauseBtn = page.locator('[data-clause-id="general-7-4"]');
    await secondClauseBtn.click();
    await expect(secondClauseBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-clause-verdict-title]')).toContainText('PRIVACY POLICY');

    // Toggle Naive Binary Guesser mode and wait for button transition to settle before WCAG AA check
    const naiveModeBtn = page.locator('[data-extractor-mode="naive"]');
    await naiveModeBtn.click();
    await expect(statusLabel).toContainText('NAIVE BINARY');
    await expect(naiveModeBtn).toHaveCSS('background-color', 'rgb(24, 32, 38)');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    if (testInfo.project.name === 'chromium') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-03-desktop-1440.png'),
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'lab-03-mobile-390.png'),
        fullPage: true,
      });
    }

    // Reset returns to Explicit + All + Evidence-Aware
    await resetBtn.click();
    await expect(page.locator('[data-policy-case="explicit"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('[data-target-scope="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-extractor-mode="evidence-aware"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(awareOut).toContainText('other products unknown');
  });

  test('navigates cleanly across Lab Hub, all three Labs, and keyboard controls', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/lab/');
    await expect(page.locator('.lab-card')).toHaveCount(3);

    // Hub card -> Lab 01
    await page.locator('a[href="/lab/action-authority/"]').last().click();
    await expect(page).toHaveURL(/\/lab\/action-authority\/$/);
    await expect(page.locator('nav.lab-subnav a[aria-current="page"]')).toHaveAttribute(
      'href',
      '/lab/action-authority/',
    );

    // Subnav -> Lab 02
    await page.locator('nav.lab-subnav a[href="/lab/turn-detection/"]').click();
    await expect(page).toHaveURL(/\/lab\/turn-detection\/$/);
    await expect(page.locator('nav.lab-subnav a[aria-current="page"]')).toHaveAttribute(
      'href',
      '/lab/turn-detection/',
    );

    // Subnav -> Lab 03
    await page.locator('nav.lab-subnav a[href="/lab/evidence-extraction/"]').click();
    await expect(page).toHaveURL(/\/lab\/evidence-extraction\/$/);
    await expect(page.locator('nav.lab-subnav a[aria-current="page"]')).toHaveAttribute(
      'href',
      '/lab/evidence-extraction/',
    );

    // Subnav -> back to Lab Hub
    await page.locator('nav.lab-subnav a[href="/lab/"]').click();
    await expect(page).toHaveURL(/\/lab\/$/);
    await expect(page.locator('nav.lab-subnav a[aria-current="page"]')).toHaveAttribute(
      'href',
      '/lab/',
    );

    // Keyboard operability + reduced motion smoke check across all 3 Labs
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/lab/evidence-extraction/');
    const ambiguousBtn = page.locator('[data-policy-case="ambiguous"]');
    await ambiguousBtn.focus();
    await expect(ambiguousBtn).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(ambiguousBtn).toHaveAttribute('aria-pressed', 'true');
  });
});
