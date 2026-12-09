import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CRT_CHANNELS, DEFAULT_CRT_CHANNEL } from '../../src/data/instrument';

const CV_SHA256 = '70559200fc70d65e3f093c573ef3d9cf6671bc2c71e6de4dd671f86bed8eb72f';

const SCREENSHOT_DIR = join(process.cwd(), 'test-results/screenshots/m2');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 720 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 900 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'case-01', path: '/work/conversational-ai/' },
  { name: 'case-02', path: '/work/vendor-policy-intelligence/' },
  { name: 'not-found', path: '/non-existent-route-check/' },
] as const;

test.describe('Milestone 2 cross-browser & responsive verification', () => {
  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      test(`${route.name} renders cleanly without overflow or broken assets at ${vp.name}`, async ({
        page,
      }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            if (route.name === 'not-found' && msg.text().includes('status of 404')) {
              return;
            }
            errors.push(msg.text());
          }
        });

        await page.setViewportSize({ width: vp.width, height: vp.height });
        const response = await page.goto(route.path);
        if (route.name === 'not-found') {
          expect(response?.status()).toBe(404);
        } else {
          expect(response?.status()).toBe(200);
        }

        await page.evaluate(() => document.fonts.ready);

        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('a[href*="/prototypes/"]')).toHaveCount(0);

        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(hasOverflow).toBe(false);
        expect(errors).toEqual([]);
      });
    }
  }

  test('validates internal links and portrait image natural dimensions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const portraitImg = page.locator('.portrait-mount__img');
    await portraitImg.scrollIntoViewIfNeeded();
    await expect(portraitImg).toBeVisible();
    await expect
      .poll(() =>
        portraitImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
      )
      .toBe(true);

    // Check internal route links resolve HTTP 200
    const internalLinks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href^="/"]'))
        .map((a) => a.getAttribute('href'))
        .filter((href): href is string => href !== null && !href.startsWith('/#')),
    );

    for (const href of new Set(internalLinks)) {
      const res = await page.request.get(href);
      expect(res.status()).toBe(200);
    }
  });

  test('keeps mobile hero CTAs and Build/Break switch clear inside 390x844 viewport', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const heading = page.locator('#hero-heading');
    const switchBtn = page.locator('#inspection-mode-switch');
    const contactBtn = page.locator('section.poster-hero a[href="#contact"]');
    const cvBtn = page.locator(
      'section.poster-hero a[href="/Vighnesh_Nama_AI_Engineer_CV.pdf"][download="Vighnesh_Nama_AI_Engineer_CV.pdf"]',
    );

    await expect(heading).toBeVisible();
    await expect(switchBtn).toBeVisible();
    await expect(contactBtn).toBeVisible();
    await expect(cvBtn).toBeVisible();

    const [mobileDownload] = await Promise.all([page.waitForEvent('download'), cvBtn.click()]);
    expect(mobileDownload.suggestedFilename()).toBe('Vighnesh_Nama_AI_Engineer_CV.pdf');
    expect(
      createHash('sha256')
        .update(await readFile(await mobileDownload.path()))
        .digest('hex'),
    ).toBe(CV_SHA256);

    const switchBox = await switchBtn.boundingBox();
    expect(switchBox).not.toBeNull();
    expect(switchBox!.y + switchBox!.height).toBeLessThanOrEqual(844);

    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'home-mobile-390-hero.png') });
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'home-mobile-390-full.png'),
        fullPage: true,
      });
    }
  });

  test('keeps desktop hero and Curiosity Machine CRT inside 1440x900 initial viewport', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const crt = page.locator('#v3-crt');
    await expect(crt).toBeVisible();

    const crtBox = await crt.boundingBox();
    expect(crtBox).not.toBeNull();
    expect(crtBox!.y + crtBox!.height).toBeLessThanOrEqual(900);

    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'home-desktop-1440-hero.png') });
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'home-desktop-1440-build.png'),
        fullPage: true,
      });
    }
  });

  test('keeps CRT channel state synchronized, exposes break feedback, and navigates to case studies', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const crt = page.locator('#v3-crt');
    const label = crt.locator('[data-crt-label]');
    const caption = crt.locator('[data-crt-caption]');
    const decision = page.locator('[data-bench-decision]');

    await expect(crt).toHaveAttribute('data-crt-channel', DEFAULT_CRT_CHANNEL.id);
    await expect(label).toHaveText(DEFAULT_CRT_CHANNEL.hudTitle);
    await expect(caption).toHaveText(DEFAULT_CRT_CHANNEL.caption);
    await expect(page.locator('[data-crt-target="voice"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(decision).toBeVisible();

    for (const channel of CRT_CHANNELS.slice(1).concat(CRT_CHANNELS[0]!)) {
      await page.locator(`[data-crt-target="${channel.id}"]`).click();
      await expect(crt).toHaveAttribute('data-crt-channel', channel.id);
      await expect(label).toHaveText(channel.hudTitle);
      await expect(caption).toHaveText(channel.caption);
    }

    // Break mode updates the visible outcome and decision.
    await page.locator('#inspection-mode-switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-inspect-mode', 'break');
    await expect(decision).toBeVisible();
    await expect(page.locator('.margin-errata-band')).toBeVisible();

    if (testInfo.project.name === 'chromium') {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'home-desktop-1440-break.png'),
        fullPage: true,
      });
    }

    // Layer probe interaction
    const probeButtons = page.locator('[data-layer-probe] [data-probe-index]');
    const probePanels = page.locator('[data-layer-probe] [data-probe-panel]');
    await probeButtons.nth(2).click();
    await expect(probeButtons.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect(probePanels.nth(2)).toBeVisible();

    // Direct navigation to shareable Case Study 01 -> Case Study 02 -> back to homepage
    await page.locator('a[href="/work/conversational-ai/"]').first().click();
    await expect(page).toHaveURL(/\/work\/conversational-ai\/$/);
    await expect(page.locator('h1')).toHaveText('Conversational AI Platform');
    const tocIds01 = await page.evaluate(() =>
      Array.from(document.querySelectorAll('aside.case-study__rail a[href^="#"]')).map(
        (a) => a.getAttribute('href')?.slice(1) ?? '',
      ),
    );
    for (const id of tocIds01) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'case-01-desktop-1440.png'),
        fullPage: true,
      });
    }

    await page.locator('a[href="/work/vendor-policy-intelligence/"]').first().click();
    await expect(page).toHaveURL(/\/work\/vendor-policy-intelligence\/$/);
    await expect(page.locator('h1')).toHaveText('AI Vendor Policy Intelligence');
    const tocIds02 = await page.evaluate(() =>
      Array.from(document.querySelectorAll('aside.case-study__rail a[href^="#"]')).map(
        (a) => a.getAttribute('href')?.slice(1) ?? '',
      ),
    );
    for (const id of tocIds02) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'case-02-desktop-1440.png'),
        fullPage: true,
      });
    }

    // Navigate cleanly back via breadcrumb
    await page.locator('a.case-study__back').click();
    await expect(page).toHaveURL(/\/#work$/);
  });

  test('passes WCAG AA axe audit across homepage (Build & Break), case studies, and 404 page', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.locator('#inspection-mode-switch').click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.goto('/work/conversational-ai/');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.goto('/work/vendor-policy-intelligence/');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.goto('/non-existent-route-check/');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test('verifies 404 navigation recovery, copy button fallback, enabled CV downloads on desktop and mobile, and reduced motion', async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });

    // Check 404 recovery
    await page.goto('/unknown-page-test/');
    await expect(page.locator('h1')).toHaveText('This page does not exist.');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: join(SCREENSHOT_DIR, '404-desktop-1440.png') });
    }
    await page.locator('a[href="/"]').first().click();
    await expect(page).toHaveURL(/\/$/);

    // Check enabled CV download links in hero + contact (zero pending disabled placeholders)
    await expect(page.locator('[aria-disabled="true"]')).toHaveCount(0);
    const cvLinks = page.locator(
      'a[href="/Vighnesh_Nama_AI_Engineer_CV.pdf"][download="Vighnesh_Nama_AI_Engineer_CV.pdf"]',
    );
    await expect(cvLinks).toHaveCount(2);

    const pdfResponse = await page.request.get('/Vighnesh_Nama_AI_Engineer_CV.pdf');
    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
    const pdfBytes = await pdfResponse.body();
    expect(pdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    await cvLinks.nth(1).scrollIntoViewIfNeeded();
    await cvLinks.nth(1).focus();
    await expect(cvLinks.nth(1)).toBeFocused();
    const [desktopDownload] = await Promise.all([
      page.waitForEvent('download'),
      cvLinks.nth(1).click(),
    ]);
    expect(desktopDownload.suggestedFilename()).toBe('Vighnesh_Nama_AI_Engineer_CV.pdf');
    expect(
      createHash('sha256')
        .update(await readFile(await desktopDownload.path()))
        .digest('hex'),
    ).toBe(CV_SHA256);

    // Clipboard copy (WebKit-safe click + Chromium CommandEvent test)
    const copyBtn = page.locator('button[command="--copy"]');
    await copyBtn.click();
    const status = page.locator('.copy-status');
    await expect(status).toHaveAttribute('data-visible', 'true');

    // Mobile screenshots on case study & 320px hero
    if (testInfo.project.name === 'chromium') {
      await page.setViewportSize({ width: 320, height: 720 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: join(SCREENSHOT_DIR, 'home-mobile-320-hero.png') });

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/work/conversational-ai/');
      await page.screenshot({
        path: join(SCREENSHOT_DIR, 'case-01-mobile-390.png'),
        fullPage: true,
      });
    }
  });
});
