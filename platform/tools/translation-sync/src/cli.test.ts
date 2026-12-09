import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main, parseArgs, validateScope } from './cli.js';
import { TOC_PATH } from './toc.js';

describe('parseArgs', () => {
  it('parses a subcommand and flags', () => {
    expect(parseArgs(['sync', '--locale', 'es', '--dry-run'])).toEqual({
      command: 'sync',
      flags: { locale: 'es', 'dry-run': true },
    });
  });

  it('treats a bare flag as boolean', () => {
    const { flags } = parseArgs(['resolve-target', '--locale', 'pt-br']);
    expect(flags.locale).toBe('pt-br');
  });
});

describe('validateScope', () => {
  it('accepts a plain directory name and the empty (all) scope', () => {
    expect(validateScope('voyageai')).toBe('voyageai');
    expect(validateScope('nested/path')).toBe('nested/path');
    expect(validateScope('')).toBe('');
  });

  it('rejects traversal and absolute scopes', () => {
    expect(() => validateScope('..')).toThrow(/relative path/);
    expect(() => validateScope('../secrets')).toThrow(/relative path/);
    expect(() => validateScope('foo/../bar')).toThrow(/relative path/);
    expect(() => validateScope('/etc')).toThrow(/relative path/);
    expect(() => validateScope('C:\\Windows')).toThrow(/relative path/);
  });
});

describe('main sync', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const TOC = JSON.stringify([{ label: 'Get Started' }, { label: 'find' }]);

  async function runCli(toc?: string): Promise<{ code: number; stdout: string; stderr: string }> {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-'));
    const source = path.join(base, 'source');
    const target = path.join(base, 'target');
    const write = (root: string, rel: string, body: string) => {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.writeFileSync(path.join(root, rel), body);
    };
    write(source, 'content-mdx/voyageai/index.mdx', '# Hello');
    write(source, 'content-mdx/voyageai/images/a.png', 'PNG');
    write(target, 'content-mdx/voyageai/gone.mdx', '# Gone');
    if (toc !== undefined) write(source, TOC_PATH, toc);

    const capture = (stream: NodeJS.WriteStream) => vi.spyOn(stream, 'write').mockReturnValue(true);
    const stdout = capture(process.stdout);
    const stderr = capture(process.stderr);
    const code = await main(['sync', '--source', source, '--target', target, '--backend', 'stub']);
    const text = (spy: typeof stdout) => spy.mock.calls.map(([chunk]) => String(chunk)).join('');
    return { code, stdout: text(stdout), stderr: text(stderr) };
  }

  it('prints the content summary', async () => {
    const { code, stdout, stderr } = await runCli();
    expect(code).toBe(0);
    expect(stdout).toMatch(/^translated=1 copied=1 removed=1 failed=0$/m);
    expect(stderr).toBe('');
  });

  it('prints a toc line when the source has a TOC', async () => {
    const { code, stdout } = await runCli(TOC);
    expect(code).toBe(0);
    expect(stdout).toMatch(/^toc: translated=1 reused=0 removed=0 failed=0$/m);
  });

  it('omits the toc line when the source has no TOC', async () => {
    expect((await runCli()).stdout).not.toMatch(/^toc:/m);
  });

  it('prints a usage line when the run recorded usage', async () => {
    const { code, stdout } = await runCli(TOC);
    expect(code).toBe(0);
    expect(stdout).toMatch(/^usage: calls=\d+ input=\d+ output=\d+$/m);
  });

  it('counts a TOC failure in the content summary, prints a TOC FAIL line, and exits 1', async () => {
    const { code, stdout, stderr } = await runCli('{}');
    expect(code).toBe(1);
    expect(stdout).toMatch(/^translated=1 copied=1 removed=1 failed=1$/m);
    expect(stderr).toBe(`FAIL ${TOC_PATH}: ${TOC_PATH} must be a JSON array of TOC items\n`);
  });
});
