import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const docs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
    shortTitle: z.string(),
    chapter: z.number(),
    order: z.number(),
    section: z.string(),
    description: z.string(),
    version: z.enum(['latest', 'main']),
  }),
});

export const collections = { docs };
