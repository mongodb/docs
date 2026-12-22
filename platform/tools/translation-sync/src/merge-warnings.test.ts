import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergeWarnings, timestampStamp } from './merge-warnings.js';

const NOW = new Date('2026-12-17T15:30:45.123Z');

function line(file: string, direction: 'reduced' | 'increased' = 'increased'): string {
  return JSON.stringify({ file, key: 'k', term: 'oplog', direction, found: 3, expected: 2 });
}

function setup(): { dir: string; target: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-warnings-'));
  const target = path.join(dir, 'target');
  fs.mkdirSync(target);
  return { dir, target };
}

describe('timestampStamp', () => {
  it('is colon-free and sorts by time', () => {
    expect(timestampStamp(NOW)).toBe('20261217T153045Z');
    expect(timestampStamp(new Date('2026-12-18T00:00:00Z')) > timestampStamp(NOW)).toBe(true);
  });
});

describe('mergeWarnings', () => {
  it('joins every shard file into one timestamped file in the target warnings directory', () => {
    const { dir, target } = setup();
    const a = path.join(dir, 'a.jsonl');
    const b = path.join(dir, 'b.jsonl');
    fs.writeFileSync(a, `${line('a.mdx')}\n`);
    fs.writeFileSync(b, `${line('b.mdx', 'reduced')}\n${line('c.mdx')}\n`);

    const result = mergeWarnings({
      files: [a, path.join(dir, 'missing.jsonl'), b],
      targetRoot: target,
      runId: '49837810975',
      now: NOW,
    });

    expect(result.written).toBe('warnings/20261217T153045Z-49837810975.jsonl');
    expect(result.count).toBe(3);
    const body = fs.readFileSync(path.join(target, result.written!), 'utf8').trimEnd().split('\n');
    expect(body.map((l) => JSON.parse(l).file)).toEqual(['a.mdx', 'b.mdx', 'c.mdx']);
    expect(result.markdown).toContain('### Translation warnings (3)');
    expect(result.markdown).toContain('| `b.mdx` | `k` | oplog | reduced | 3/2 |');
    expect(result.markdown).toContain('warnings/20261217T153045Z-49837810975.jsonl');
  });

  it('writes no file and no summary when there are no warnings', () => {
    const { dir, target } = setup();
    const empty = path.join(dir, 'empty.jsonl');
    fs.writeFileSync(empty, '');

    const result = mergeWarnings({ files: [empty], targetRoot: target, runId: '1', now: NOW });

    expect(result).toEqual({ written: null, count: 0, skipped: 0, markdown: '' });
    expect(fs.existsSync(path.join(target, 'warnings'))).toBe(false);
  });

  it('caps the summary table but keeps every line in the file', () => {
    const { dir, target } = setup();
    const many = path.join(dir, 'many.jsonl');
    fs.writeFileSync(many, Array.from({ length: 130 }, (_, i) => line(`f${i}.mdx`)).join('\n'));

    const result = mergeWarnings({ files: [many], targetRoot: target, runId: '1', now: NOW });

    expect(result.count).toBe(130);
    expect(result.markdown).toContain('30 more in the file.');
    expect(result.markdown).not.toContain('f100.mdx');
    expect(fs.readFileSync(path.join(target, result.written!), 'utf8').trimEnd().split('\n')).toHaveLength(130);
  });

  it('escapes pipes so a file name cannot break the table', () => {
    const { dir, target } = setup();
    const f = path.join(dir, 'f.jsonl');
    fs.writeFileSync(f, `${line('a|b.mdx')}\n`);
    expect(mergeWarnings({ files: [f], targetRoot: target, runId: '1', now: NOW }).markdown).toContain('a\\|b.mdx');
  });

  it('skips a truncated last line and still merges the rest', () => {
    const { dir, target } = setup();
    const f = path.join(dir, 'f.jsonl');
    fs.writeFileSync(f, `${line('a.mdx')}\n${line('b.mdx')}\n{"file":"c.mdx","key":"k","te`);

    const result = mergeWarnings({ files: [f], targetRoot: target, runId: '1', now: NOW });

    expect(result.count).toBe(2);
    expect(result.skipped).toBe(1);
    expect(result.markdown).toContain('1 unreadable line(s) were skipped');
    const body = fs.readFileSync(path.join(target, result.written!), 'utf8').trimEnd().split('\n');
    expect(body.map((l) => JSON.parse(l).file)).toEqual(['a.mdx', 'b.mdx']);
  });

  it('skips lines that are valid JSON but not a record', () => {
    const { dir, target } = setup();
    const f = path.join(dir, 'f.jsonl');
    fs.writeFileSync(f, `${line('a.mdx')}\nnull\n42\n[1]\n`);

    const result = mergeWarnings({ files: [f], targetRoot: target, runId: '1', now: NOW });

    expect(result.count).toBe(1);
    expect(result.skipped).toBe(3);
  });

  it('writes no file, but says so, when every line is unreadable', () => {
    const { dir, target } = setup();
    const f = path.join(dir, 'f.jsonl');
    fs.writeFileSync(f, '{"file":"a.mdx","ke');

    const result = mergeWarnings({ files: [f], targetRoot: target, runId: '1', now: NOW });

    expect(result.written).toBeNull();
    expect(result.skipped).toBe(1);
    expect(result.markdown).toContain('1 unreadable line(s) were skipped');
    expect(fs.existsSync(path.join(target, 'warnings'))).toBe(false);
  });
});
