import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: z.object({
    index: z.string(),
    title: z.string(),
    categoryLabel: z.string(),
    timelineOrStatus: z.string(),
    isInDevelopment: z.boolean(),
    disclosureScope: z.enum(['public', 'provisional-generic']),
    scopeBadge: z.string(),
    scopeNotice: z.string(),
    leadQuestion: z.string(),
    diagramId: z.enum(['voice-wave', 'policy-lens']),
    implementedItems: z.array(z.string()).optional(),
    plannedItems: z.array(z.string()).optional(),
    stackLabel: z.string().optional(),
    stackItems: z.array(z.string()).optional(),
    sections: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
      }),
    ),
    seoTitle: z.string(),
    seoDescription: z.string(),
    order: z.number().int().positive(),
  }),
});

// Phase 3 readiness: article notes remain unpublished while draft: true
const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    publishedAt: z.string().optional(),
    tags: z.array(z.string()),
    draft: z.boolean().default(true),
  }),
});

export const collections = { work, notes };
