import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CRT_CHANNELS,
  DEFAULT_CRT_CHANNEL,
  getModeReadout,
  getNextInspectMode,
  resolveCrtChannel,
} from '../../src/data/instrument';
import {
  ABOUT,
  CAPABILITIES,
  CONTACT,
  PROFILE,
  PROJECTS,
  SITE_META,
} from '../../src/data/portfolio';

const DIST_DIR = resolve(process.cwd(), 'dist');
const SRC_DIR = resolve(process.cwd(), 'src');

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

describe('Instrument state machine & CRT channel SSOT', () => {
  it('defaults to CH-01 voice channel and resolves unknown/empty inputs safely', () => {
    expect(DEFAULT_CRT_CHANNEL.id).toBe('voice');
    expect(CRT_CHANNELS.map((channel) => channel.id)).toEqual(['loop', 'voice', 'policy']);
    expect(resolveCrtChannel('voice').hudTitle).toContain('CH-01');
    expect(resolveCrtChannel('policy').hudTitle).toContain('CH-02');
    expect(resolveCrtChannel('unknown')).toEqual(DEFAULT_CRT_CHANNEL);
    expect(resolveCrtChannel(null)).toEqual(DEFAULT_CRT_CHANNEL);
  });

  it('toggles build and break modes deterministically with clear readouts', () => {
    expect(getNextInspectMode('build')).toBe('break');
    expect(getNextInspectMode('break')).toBe('build');
    expect(getModeReadout('build')).toContain('reply continues');
    expect(getModeReadout('break')).toContain('agent stops');
  });
});

describe('Public content boundaries & copy discipline', () => {
  it('contains strictly two approved projects, four capability groups, and zero em dashes', () => {
    expect(PROJECTS).toHaveLength(2);
    expect(PROJECTS[0]?.slug).toBe('conversational-ai');
    expect(PROJECTS[1]?.slug).toBe('vendor-policy-intelligence');
    expect(CAPABILITIES.groups.map((g) => g.heading)).toEqual([
      'AI Engineering',
      'Conversational AI',
      'Backend Engineering',
      'Reliability and Evaluation',
    ]);

    const serialized = JSON.stringify({
      PROFILE,
      PROJECTS,
      CAPABILITIES,
      ABOUT,
      CONTACT,
      SITE_META,
    });
    expect(serialized).not.toContain('\u2014');
  });

  it('avoids risky template directives or AVIF assets in src/', () => {
    const srcFiles = collectFiles(SRC_DIR);
    for (const file of srcFiles) {
      expect(file.endsWith('.avif')).toBe(false);
      if (file.endsWith('.astro') || file.endsWith('.md')) {
        const contents = readFileSync(file, 'utf8');
        expect(contents).not.toContain('define:vars');
        expect(contents).not.toContain('transition:');
        if (file.endsWith('.md')) {
          expect(contents.toLowerCase()).not.toContain('<script');
        }
      }
    }
  });
});

describe('Milestone 2 & Interactive Lab built bundle verification', () => {
  it('emits index, two work case studies, lab hub, all three labs, and 404 with optimized fonts/portrait and zero drafts', () => {
    expect(existsSync(DIST_DIR)).toBe(true);
    expect(existsSync(join(DIST_DIR, 'index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'work/conversational-ai/index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'work/vendor-policy-intelligence/index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'lab/index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'lab/action-authority/index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'lab/turn-detection/index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'lab/evidence-extraction/index.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, '404.html'))).toBe(true);
    expect(existsSync(join(DIST_DIR, 'prototypes'))).toBe(false);
    expect(existsSync(join(DIST_DIR, 'notes'))).toBe(false);

    const allDistFiles = collectFiles(DIST_DIR);
    const pdfFiles = allDistFiles.filter((file) => file.endsWith('.pdf'));
    const sourceMaps = allDistFiles.filter((file) => file.endsWith('.map'));
    const woffLegacy = allDistFiles.filter((file) => file.endsWith('.woff'));
    const woff2Fonts = allDistFiles.filter((file) => file.endsWith('.woff2'));
    const portraitWebp = allDistFiles.filter(
      (file) => file.includes('portrait') && file.endsWith('.webp'),
    );

    expect(pdfFiles).toEqual([join(DIST_DIR, 'Vighnesh_Nama_AI_Engineer_CV.pdf')]);
    expect(sourceMaps).toEqual([]);
    expect(woffLegacy).toEqual([]);
    expect(woff2Fonts.length).toBeLessThanOrEqual(8);
    expect(portraitWebp.length).toBeGreaterThanOrEqual(1);

    const totalFontBytes = woff2Fonts.reduce((sum, file) => sum + statSync(file).size, 0);
    expect(totalFontBytes).toBeLessThan(300 * 1024);
  });

  it('enforces noindex, zero dev/prototype leftover phrases, and zero confidential leaks across dist/', () => {
    const htmlRoutes = [
      join(DIST_DIR, 'index.html'),
      join(DIST_DIR, 'work/conversational-ai/index.html'),
      join(DIST_DIR, 'work/vendor-policy-intelligence/index.html'),
      join(DIST_DIR, 'lab/index.html'),
      join(DIST_DIR, 'lab/action-authority/index.html'),
      join(DIST_DIR, 'lab/turn-detection/index.html'),
      join(DIST_DIR, 'lab/evidence-extraction/index.html'),
      join(DIST_DIR, '404.html'),
    ];

    const globalForbidden = [
      'reney',
      'renate',
      'sarvam',
      'elevenlabs',
      'deepgram',
      'pgvector',
      '95945',
      '3.4s',
      '1.7s',
      '0.88',
      '0.89',
      '890ms',
      '9/9',
      'pre-pilot',
      '/prototypes/',
      'prototype preview',
      'pdf pending',
      'public cv edition being updated',
      'awaiting owner',
      'pending owner upload',
      'pending disclosure clearance',
      'disclosure clearance',
      'curiosity machine prototype',
      'option b',
    ];

    for (const routeFile of htmlRoutes) {
      const html = readFileSync(routeFile, 'utf8');
      expect(html).toContain('name="robots" content="noindex, nofollow"');
      expect(html).not.toContain('\u2014');
      expect(html).not.toContain('{#');

      const lowerHtml = html.toLowerCase();
      for (const term of globalForbidden) {
        expect(lowerHtml).not.toContain(term);
      }
    }

    // Lab routes explicitly mark simulated deterministic behavior
    for (const labFile of [
      join(DIST_DIR, 'lab/index.html'),
      join(DIST_DIR, 'lab/action-authority/index.html'),
      join(DIST_DIR, 'lab/turn-detection/index.html'),
      join(DIST_DIR, 'lab/evidence-extraction/index.html'),
    ]) {
      expect(readFileSync(labFile, 'utf8')).toContain('DETERMINISTIC SIMULATION');
    }

    // Conversational AI case study retains Option B generic confidentiality boundaries
    const caseStudyOneHtml = readFileSync(
      join(DIST_DIR, 'work/conversational-ai/index.html'),
      'utf8',
    ).toLowerCase();
    for (const gatedTerm of ['livekit', 'fastapi', 'postgresql', 'celery', 'redis']) {
      expect(caseStudyOneHtml).not.toContain(gatedTerm);
    }
  });
});
