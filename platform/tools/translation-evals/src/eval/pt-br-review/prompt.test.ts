import { describe, it, expect } from 'vitest';
import { buildReviewPrompt } from './prompt.js';

const HOLDOUT_PHRASES = [
  'Pipelines de agregação oferecem',
  'Pipelines de agregação executados',
  'pelo campo `rated`',
  'por `rated`',
  '`$filter`',
  'estágio `$lookup`',
  'usar `$lookup`',
  'operador `$regex`',
  'subconsultas correlacionadas',
];

describe('buildReviewPrompt category 2', () => {
  const prompt = buildReviewPrompt('src', 'out');

  it('sends a code token that only lacks an article to category 1', () => {
    expect(prompt).toContain('only missing an article');
    expect(prompt).toContain('"com `$match`" → "com o `$match`"');
  });

  it('no longer treats any bare token that reads as incomplete as category 2', () => {
    expect(prompt).not.toContain('reads as incomplete');
  });

  it('lists idiomatic cases that must not be flagged', () => {
    expect(prompt).toContain('chame `limit()`');
    expect(prompt).toContain('em que `_id` é igual');
    expect(prompt).toContain('valores `sku`');
  });

  it('does not reuse the old category 2 example that mirrored category 1', () => {
    expect(prompt).not.toContain('usar `$match`');
  });
});

describe('buildReviewPrompt', () => {
  it('uses no example drawn from the hold-out reviewer comments', () => {
    const prompt = buildReviewPrompt('src', 'out');
    const leaked = HOLDOUT_PHRASES.filter((phrase) => prompt.includes(phrase));
    expect(leaked).toEqual([]);
  });
});
