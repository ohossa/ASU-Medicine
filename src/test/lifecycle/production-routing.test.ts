/** @vitest-environment node */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
const fallback = config.rewrites.find((rewrite: { destination: string }) => rewrite.destination === '/');

describe('production SPA fallback', () => {
  it('uses the clean root internally for study deep links, with their browser search intact', () => {
    expect(config.cleanUrls).toBe(true);
    expect(fallback).toBeDefined();
    const match = new RegExp('^' + fallback.source + '$');
    for (const path of ['/year-3/mug-3/mcq', '/year-3/mug-3/essay', '/year-3/mug-3/practical']) {
      expect(match.test(new URL(path + '?question=MUG3-CH101-ANAT-0029', 'https://asu.codes').pathname)).toBe(true);
    }
  });

  it('leaves APIs, workers, documents and missing static assets out of the HTML fallback', () => {
    const match = new RegExp('^' + fallback.source + '$');
    for (const path of ['/', '/api', '/api/learning', '/assets/old', '/assets/missing.js', '/version.json', '/sw.js', '/.well-known/a.json']) {
      expect(match.test(path), path).toBe(false);
    }
  });
});
