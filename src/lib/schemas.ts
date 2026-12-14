import { z } from 'astro/zod';

/** The `image` helper Astro passes to collection schemas (stubbed in tests). */
export type ImageFn<T extends z.ZodType = z.ZodType> = () => T;

export const projectStatuses = ['live', 'in-progress', 'coming', 'concept'] as const;

/** Drawings made in code, for a project with no photos yet. */
export const drawings = ['sizes', 'range'] as const;

export function projectSchema<T extends z.ZodType>(image: ImageFn<T>) {
  const picture = z.union([
    z.object({ src: image(), alt: z.string().min(1), caption: z.string().optional(), size: z.enum(['full', 'half', 'third', 'quarter', 'phone']).default('full') }),
    z.object({ drawing: z.enum(drawings), caption: z.string().optional() }),
  ]);
  const chapter = z.object({
    text: z.string(),
    points: z.array(z.string()).default([]),
    pictures: z.array(picture).default([]),
    /** A plain line under the pictures, such as saying that people shown are samples. */
    note: z.string().optional(),
  });
  return z
    .object({
      title: z.string(),
      order: z.number(),
      featured: z.boolean().default(false),
      status: z.enum(projectStatuses),
      statusNote: z.string().optional(),
      summary: z.string(),
      client: z.string().optional(),
      links: z
        .object({
          live: z.url().optional(),
          preview: z.url().optional(),
          recording: z.string().optional(),
        })
        .default({}),
      /** A tall photo, cropped to 4:5: shown on the homepage when there is no preview, and beside "Next project". */
      cover: image().optional(),
      coverAlt: z.string().optional(),
      /** On the homepage: the website on a computer, with its phone version standing in front. Shown in place of the cover. */
      preview: z.object({ site: image(), phone: image(), alt: z.string().min(1) }).optional(),
      /** The large picture that opens the project page. */
      lead: z.object({ src: image(), alt: z.string().min(1), caption: z.string().optional() }).optional(),
      /** The project page, in three chapters, then where it has got to (never a claimed result). */
      idea: chapter.optional(),
      planning: chapter.optional(),
      execution: chapter.optional(),
      now: z.string().optional(),
    })
    .superRefine((p, ctx) => {
      if (p.status === 'live' && !p.links.live) {
        ctx.addIssue({ code: 'custom', path: ['links', 'live'], message: 'A live project needs links.live' });
      }
      if (p.status === 'coming' && !p.statusNote) {
        ctx.addIssue({ code: 'custom', path: ['statusNote'], message: 'A coming project needs a statusNote' });
      }
    });
}
