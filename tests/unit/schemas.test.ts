import { describe, expect, test } from 'vitest';
import { z } from 'astro/zod';
import { projectSchema } from '../../src/lib/schemas';

const image = () => z.string();

const baseProject = { title: 'Tollo', order: 5, summary: 'A shift-work platform.' };

describe('projectSchema', () => {
  test('rejects a live project without links.live', () => {
    const result = projectSchema(image).safeParse({ ...baseProject, status: 'live' });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('links.live');
  });

  test('accepts a concept project with no links', () => {
    const result = projectSchema(image).safeParse({ ...baseProject, status: 'concept' });
    expect(result.success).toBe(true);
  });

  test('rejects a coming project without a statusNote', () => {
    const result = projectSchema(image).safeParse({ ...baseProject, status: 'coming' });
    expect(result.success).toBe(false);
  });

  test('a chapter takes words, points and pictures, each picture needing its own alt text', () => {
    const chapter = (alt: string) => ({ ...baseProject, status: 'concept', planning: { text: 'A plan.', pictures: [{ src: 'c.png', alt }] } });
    const ok = projectSchema(image).safeParse(chapter('A sketch'));
    expect(ok.success).toBe(true);
    expect(ok.data?.planning?.points).toEqual([]);
    expect(projectSchema(image).safeParse(chapter('')).success).toBe(false);
  });

  test('a picture can be a drawing made in code, but only one that exists', () => {
    const chapter = (drawing: string) => ({ ...baseProject, status: 'concept', planning: { text: 'A plan.', pictures: [{ drawing }] } });
    expect(projectSchema(image).safeParse(chapter('sizes')).success).toBe(true);
    expect(projectSchema(image).safeParse(chapter('unknown')).success).toBe(false);
  });
});
