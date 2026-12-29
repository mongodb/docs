import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { TranslationWarning } from '@mongodb-docs/translation-service';
import { WarningsLog } from './warnings.js';

const meta = { provider: 'anthropic', model: 'claude-sonnet-5-5' } as never;

function warning(code: TranslationWarning['code'], found: number, expected: number): TranslationWarning {
  return {
    code,
    message: 'm',
    term: 'oplog',
    found,
    expected,
    source: 'The oplog and the oplog',
    translated: 'translated',
  };
}

function tmpFile(): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'warnings-')), 'out', 'warnings.jsonl');
}

describe('WarningsLog', () => {
  it('writes one JSON line per warning with the file, key, locale and direction', () => {
    const out = tmpFile();
    const log = new WarningsLog(out, 'es', () => new Date('2026-12-17T10:00:00Z'));
    log.forFile('content-mdx/manual/a.mdx')(
      {
        k1: [warning('PLACEHOLDER_COUNT_REDUCED', 1, 2)],
        k2: [warning('PLACEHOLDER_COUNT_INCREASED', 3, 2)],
      },
      meta,
    );

    const lines = fs.readFileSync(out, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
    expect(log.count).toBe(2);
    expect(lines).toMatchObject([
      {
        at: '2026-12-17T10:00:00.000Z',
        locale: 'es',
        provider: 'anthropic',
        model: 'claude-sonnet-5-5',
        file: 'content-mdx/manual/a.mdx',
        key: 'k1',
        direction: 'reduced',
        code: 'PLACEHOLDER_COUNT_REDUCED',
        term: 'oplog',
        found: 1,
        expected: 2,
      },
      { key: 'k2', direction: 'increased', code: 'PLACEHOLDER_COUNT_INCREASED', found: 3 },
    ]);
  });

  it('labels a term the translation wrote out in place of its token', () => {
    const out = tmpFile();
    const logged: string[] = [];
    const log = new WarningsLog(out, 'pt-br', undefined, (line) => logged.push(line));
    log.forFile('content-mdx/manual/a.mdx')(
      { k1: [{ ...warning('PLACEHOLDER_WRITTEN_OUT', 0, 1), written: 'Oplogs' }] },
      meta,
    );

    expect(JSON.parse(fs.readFileSync(out, 'utf8'))).toMatchObject({
      direction: 'written out',
      code: 'PLACEHOLDER_WRITTEN_OUT',
      written: 'Oplogs',
    });
    expect(logged).toEqual(['WARN content-mdx/manual/a.mdx k1: "oplog" 0/1 (written out as "Oplogs")']);
  });

  it('writes an identical warning once when a file is translated again after a retry', () => {
    const out = tmpFile();
    const log = new WarningsLog(out, 'es');
    const handler = log.forFile('a.mdx');
    const batch = { k1: [warning('PLACEHOLDER_COUNT_INCREASED', 3, 2)] };
    handler(batch, meta);
    handler(batch, meta);
    expect(log.count).toBe(1);
    expect(fs.readFileSync(out, 'utf8').trimEnd().split('\n')).toHaveLength(1);
  });

  it('counts warnings but writes nothing when no output path is set', () => {
    const log = new WarningsLog(undefined, 'es');
    log.forFile('a.mdx')({ k1: [warning('PLACEHOLDER_COUNT_REDUCED', 1, 2)] }, meta);
    expect(log.count).toBe(1);
  });

  it('creates no file when there are no warnings', () => {
    const out = tmpFile();
    const log = new WarningsLog(out, 'es');
    expect(log.count).toBe(0);
    expect(fs.existsSync(out)).toBe(false);
  });

  it('logs one WARN line per new warning, without writing a file', () => {
    const lines: string[] = [];
    const log = new WarningsLog(undefined, 'es', undefined, (line) => lines.push(line));
    const handler = log.forFile('content-mdx/manual/a.mdx');
    const batch = {
      k1: [warning('PLACEHOLDER_COUNT_INCREASED', 3, 2)],
      k2: [warning('PLACEHOLDER_COUNT_REDUCED', 1, 2)],
    };
    handler(batch, meta);
    handler(batch, meta);
    expect(lines).toEqual([
      'WARN content-mdx/manual/a.mdx k1: "oplog" 3/2 (increased)',
      'WARN content-mdx/manual/a.mdx k2: "oplog" 1/2 (reduced)',
    ]);
  });

  it('attributes each warning to the file its handler was made for, even when concurrent', () => {
    const out = tmpFile();
    const log = new WarningsLog(out, 'es');
    const a = log.forFile('a.mdx');
    const b = log.forFile('b.mdx');
    a({ k1: [warning('PLACEHOLDER_COUNT_REDUCED', 1, 2)] }, meta);
    b({ k1: [{ ...warning('PLACEHOLDER_COUNT_REDUCED', 1, 2), source: 'other' }] }, meta);
    a({ k2: [warning('PLACEHOLDER_COUNT_INCREASED', 3, 2)] }, meta);

    const files = fs.readFileSync(out, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l).file);
    expect(files).toEqual(['a.mdx', 'b.mdx', 'a.mdx']);
  });

  it('does not throw, and says so once, when the warnings file cannot be written', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'warnings-'));
    const blocker = path.join(base, 'blocker');
    fs.writeFileSync(blocker, 'a file where a directory is needed');
    const log = new WarningsLog(path.join(blocker, 'warnings.jsonl'), 'es');
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      const handler = log.forFile('a.mdx');
      expect(() => handler({ k1: [warning('PLACEHOLDER_COUNT_INCREASED', 3, 2)] }, meta)).not.toThrow();
      expect(() => handler({ k2: [warning('PLACEHOLDER_COUNT_REDUCED', 1, 2)] }, meta)).not.toThrow();
      expect(log.count).toBe(2);
      expect(stderr).toHaveBeenCalledTimes(1);
      expect(String(stderr.mock.calls[0]![0])).toMatch(/^warnings: could not record a translation warning/);
    } finally {
      stderr.mockRestore();
    }
  });

  it('does not throw when the log callback throws', () => {
    const log = new WarningsLog(undefined, 'es', undefined, () => {
      throw new Error('stdout closed');
    });
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(() => log.forFile('a.mdx')({ k1: [warning('PLACEHOLDER_COUNT_REDUCED', 1, 2)] }, meta)).not.toThrow();
      expect(log.count).toBe(1);
    } finally {
      stderr.mockRestore();
    }
  });
});
