import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  main,
  parseArgs,
  parseEnglishOnly,
  parseExclude,
  parseScopes,
  parseShardIndex,
  planOptions,
  syncOptions,
  tocOptions,
  validateScope,
} from './cli.js';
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

  it('settles on one spelling, so an excluded scope cannot slip past by its spelling', () => {
    expect(validateScope('./manual/upcoming')).toBe('manual/upcoming');
    expect(validateScope('manual//v8.0/')).toBe('manual/v8.0');
    expect(validateScope('manual/./v8.0')).toBe('manual/v8.0');
    expect(validateScope('manual\\v8.0')).toBe('manual/v8.0');
  });

  it('accepts a trailing /* for the files directly in a directory', () => {
    expect(validateScope('search/*')).toBe('search/*');
    expect(validateScope('manual/manual/*')).toBe('manual/manual/*');
    expect(validateScope('./search//*')).toBe('search/*');
  });

  it('rejects a wildcard anywhere else', () => {
    for (const bad of ['*', 'a*', 'a/*/b', 'search/**', '*/query', './*']) {
      expect(() => validateScope(bad)).toThrow(/only supports a trailing "\/\*"/);
    }
  });

  it('rejects a scope that is the whole tree under another spelling', () => {
    expect(() => validateScope('.')).toThrow(/whole tree/);
    expect(() => validateScope('./')).toThrow(/whole tree/);
  });

  it('rejects traversal and absolute scopes', () => {
    expect(() => validateScope('..')).toThrow(/relative path/);
    expect(() => validateScope('../secrets')).toThrow(/relative path/);
    expect(() => validateScope('foo/../bar')).toThrow(/relative path/);
    expect(() => validateScope('/etc')).toThrow(/relative path/);
    expect(() => validateScope('C:\\Windows')).toThrow(/relative path/);
  });
});

describe('parseScopes', () => {
  it('splits a comma-separated list and trims each scope', () => {
    expect(parseScopes('compass, drivers ,voyageai')).toEqual(['compass', 'drivers', 'voyageai']);
    expect(parseScopes('manual/manual/administration,manual/v8.3')).toEqual([
      'manual/manual/administration',
      'manual/v8.3',
    ]);
  });

  it('treats a blank value as the whole tree', () => {
    expect(parseScopes('')).toEqual([]);
    expect(parseScopes('  ')).toEqual([]);
  });

  it('drops duplicates and empty entries', () => {
    expect(parseScopes('atlas,,atlas, compass,')).toEqual(['atlas', 'compass']);
  });

  it('keeps a dir/* scope next to its subdirectories', () => {
    expect(parseScopes('search/*, search/query,search/*')).toEqual(['search/*', 'search/query']);
  });

  it('drops a duplicate that is spelled differently', () => {
    expect(parseScopes('atlas,./atlas/')).toEqual(['atlas']);
  });

  it('rejects a value made only of commas instead of syncing everything', () => {
    expect(() => parseScopes(',')).toThrow(/no scopes/);
  });

  it('validates every scope in the list', () => {
    expect(() => parseScopes('atlas,../secrets')).toThrow(/relative path/);
  });
});

describe('parseExclude', () => {
  it('splits a comma-separated list and trims each name', () => {
    expect(parseExclude('upcoming, drafts ,upcoming')).toEqual(['upcoming', 'drafts']);
  });

  it('treats a blank value as excluding nothing', () => {
    expect(parseExclude('')).toEqual([]);
    expect(parseExclude(' , ')).toEqual([]);
  });

  it('rejects a path, since only a directory name can match', () => {
    expect(() => parseExclude('manual/upcoming')).toThrow(/directory names, not paths/);
    expect(() => parseExclude('..')).toThrow(/directory names, not paths/);
  });
});

describe('--warnings-out', () => {
  const base = { source: '/s', target: '/t' };

  it('is passed through to the sync and toc options', () => {
    expect(
      syncOptions({ ...base, 'warnings-out': '/w.jsonl' }).warningsOut,
    ).toBe('/w.jsonl');
    expect(
      tocOptions({ ...base, 'warnings-out': '/w.jsonl' }).warningsOut,
    ).toBe('/w.jsonl');
  });

  it('is absent by default', () => {
    expect(syncOptions(base)).not.toHaveProperty('warningsOut');
    expect(tocOptions(base)).not.toHaveProperty('warningsOut');
  });
});

describe('parseEnglishOnly', () => {
  it('splits a comma-separated list and rejects a path', () => {
    expect(parseEnglishOnly('upcoming, drafts ,upcoming')).toEqual(['upcoming', 'drafts']);
    expect(parseEnglishOnly('')).toEqual([]);
    expect(() => parseEnglishOnly('manual/upcoming')).toThrow(/--english-only takes directory names, not paths/);
  });
});

describe('syncOptions', () => {
  const base = { source: '/src', target: '/dst' };

  it('excludes nothing by default', () => {
    expect(syncOptions(base).exclude).toEqual([]);
    expect(syncOptions({ ...base, exclude: '' }).exclude).toEqual([]);
    expect(syncOptions({ ...base, exclude: 'upcoming,drafts' }).exclude).toEqual(['upcoming', 'drafts']);
  });

  it('copies upcoming in English by default, and an empty value turns it off', () => {
    expect(syncOptions(base).englishOnly).toEqual(['upcoming']);
    expect(syncOptions({ ...base, 'english-only': '' }).englishOnly).toEqual([]);
    expect(syncOptions({ ...base, 'english-only': 'upcoming,drafts' }).englishOnly).toEqual(['upcoming', 'drafts']);
  });

  it('leaves the backend undefined so the model selects it', () => {
    expect(syncOptions({ ...base, model: 'claude-sonnet-5-5' }).backend).toBeUndefined();
    expect(syncOptions(base).backend).toBeUndefined();
  });

  it('leaves the model undefined so the backend supplies its default', () => {
    expect(syncOptions({ ...base, backend: 'anthropic' }).model).toBeUndefined();
    expect(syncOptions({ ...base, model: 'gpt-6' }).model).toBe('gpt-6');
  });

  it('rejects a bare flag instead of inferring it', () => {
    expect(() => syncOptions({ ...base, backend: true })).toThrow(/--backend requires a value/);
    expect(() => syncOptions({ ...base, model: true })).toThrow(/--model requires a value/);
  });

  it('rejects an empty value, such as an unset variable', () => {
    expect(() => syncOptions({ ...base, backend: '' })).toThrow(/--backend requires a value/);
    expect(() => syncOptions({ ...base, model: '' })).toThrow(/--model requires a value/);
  });

  it('keeps an explicit backend', () => {
    expect(syncOptions({ ...base, backend: 'stub' }).backend).toBe('stub');
  });

  it('defaults the scope to voyageai and parses a list', () => {
    expect(syncOptions(base).scopes).toEqual(['voyageai']);
    expect(syncOptions({ ...base, scope: 'compass,drivers' }).scopes).toEqual(['compass', 'drivers']);
  });

  it('treats an empty scope as the whole tree', () => {
    expect(syncOptions({ ...base, scope: '' }).scopes).toEqual([]);
  });

  it('rejects an unknown backend', () => {
    expect(() => syncOptions({ ...base, backend: 'nope' })).toThrow(/--backend must be one of/);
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

  it('prints a usage line when the run recorded usage', async () => {
    const { code, stdout } = await runCli();
    expect(code).toBe(0);
    // The stub backend is unpriced, so the line says so rather than omitting cost.
    expect(stdout).toMatch(/^usage: calls=\d+ input=\d+ output=\d+ cost=unpriced$/m);
  });

  it('copies upcoming in English by default, skips it with --exclude and translates it with --english-only empty', async () => {
    const run = async (extra: string[]) => {
      const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-'));
      const source = path.join(base, 'source');
      const target = path.join(base, 'target');
      fs.mkdirSync(path.join(source, 'content-mdx/voyageai/upcoming'), { recursive: true });
      fs.writeFileSync(path.join(source, 'content-mdx/voyageai/index.mdx'), '# Hello');
      fs.writeFileSync(path.join(source, 'content-mdx/voyageai/upcoming/next.mdx'), '# Next');
      const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
      vi.spyOn(process.stderr, 'write').mockReturnValue(true);
      try {
        await main(['sync', '--source', source, '--target', target, '--backend', 'stub', ...extra]);
        return stdout.mock.calls.map(([chunk]) => String(chunk)).join('');
      } finally {
        vi.restoreAllMocks();
      }
    };
    expect(await run([])).toMatch(/^translated=1 copied=1 /m);
    expect(await run(['--exclude', 'upcoming'])).toMatch(/^translated=1 copied=0 /m);
    expect(await run(['--english-only', ''])).toMatch(/^translated=2 copied=0 /m);
  });

  it('leaves the TOC alone even when the source has one', async () => {
    const { code, stdout } = await runCli(TOC);
    expect(code).toBe(0);
    expect(stdout).not.toMatch(/^toc:/m);
  });
});

describe('parseShardIndex', () => {
  it('reads a number with or without leading zeros', () => {
    expect(parseShardIndex('7')).toBe(7);
    expect(parseShardIndex('007')).toBe(7);
  });

  it('rejects anything that is not a shard number', () => {
    for (const bad of ['0', '-1', '1.5', 'abc', '']) {
      expect(() => parseShardIndex(bad), bad).toThrow(/--shard must be a number from 1/);
    }
  });
});

describe('planOptions', () => {
  const base = { source: '/src', target: '/dst', scope: 'voyageai', 'out-dir': '/tmp/plan' };

  it('needs a scope, because a default would plan something nobody asked for', () => {
    const { scope: _scope, ...without } = base;
    expect(() => planOptions(without)).toThrow(/--scope is required for plan/);
    expect(() => planOptions({ ...without, scope: true })).toThrow(/--scope is required for plan/);
  });

  it('takes an empty scope as the whole tree', () => {
    expect(planOptions({ ...base, scope: '' }).options.scopes).toEqual([]);
  });

  it('needs a folder to write the plan to', () => {
    const { 'out-dir': _out, ...without } = base;
    expect(() => planOptions(without)).toThrow(/--out-dir is required/);
  });

  it('defaults to English-only upcoming and incremental mode, and takes the commits', () => {
    expect(planOptions(base)).toMatchObject({
      outDir: '/tmp/plan',
      options: {
        scopes: ['voyageai'],
        exclude: [],
        englishOnly: ['upcoming'],
        mode: 'incremental',
        locale: 'es',
        sourceCommit: null,
      },
    });
    expect(
      planOptions({ ...base, 'source-commit': 'abc', 'target-commit': 'def', mode: 'full' }).options,
    ).toMatchObject({ sourceCommit: 'abc', targetCommit: 'def', mode: 'full' });
  });
});

describe('sync --plan', () => {
  function assignmentFile(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-plan-'));
    const file = path.join(dir, 'assignment.json');
    fs.writeFileSync(
      file,
      JSON.stringify({
        locale: 'es',
        sourceCommit: 'abc',
        targetCommit: null,
        scopes: ['voyageai'],
        exclude: ['upcoming'],
        mode: 'incremental',
        totals: { translate: 1, translateBytes: 1, copy: 0, remove: 0, unchanged: 0, shards: 1 },
        shards: [{ index: 1, translate: ['content-mdx/voyageai/index.mdx'], copy: [], remove: [], bytes: 1 }],
      }),
    );
    return file;
  }
  const base = { source: '/src', target: '/dst' };

  it('takes the files from the assignment and the shard from --shard', () => {
    const file = assignmentFile();
    expect(syncOptions({ ...base, plan: file, shard: '001' }).assigned).toMatchObject({ index: 1, file });
  });

  it('needs --plan and --shard together', () => {
    const file = assignmentFile();
    expect(() => syncOptions({ ...base, plan: file })).toThrow(/--plan and --shard go together/);
    expect(() => syncOptions({ ...base, shard: '1' })).toThrow(/--plan and --shard go together/);
  });

  it('refuses a scope, an exclude or English-only list or a mode next to a plan, since the plan holds the files', () => {
    const file = assignmentFile();
    for (const [flag, value] of [['scope', 'manual'], ['exclude', ''], ['english-only', ''], ['mode', 'full']] as const) {
      expect(() => syncOptions({ ...base, plan: file, shard: '1', [flag]: value }), flag).toThrow(
        new RegExp(`--${flag} cannot be used with --plan`),
      );
    }
  });

  it('names the file when the assignment is bad', () => {
    const file = assignmentFile();
    fs.writeFileSync(file, '[]');
    expect(() => syncOptions({ ...base, plan: file, shard: '1' })).toThrow(`${file} is not a shard assignment`);
  });
});

describe('main plan', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function setup() {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-plan-main-'));
    const source = path.join(base, 'source');
    const target = path.join(base, 'target');
    for (const [rel, body] of Object.entries({
      'content-mdx/voyageai/index.mdx': '# Hello',
      'content-mdx/voyageai/guide.mdx': '# Guide',
      'content-mdx/voyageai/logo.png': 'PNG',
    })) {
      fs.mkdirSync(path.dirname(path.join(source, rel)), { recursive: true });
      fs.writeFileSync(path.join(source, rel), body);
    }
    fs.mkdirSync(path.join(target, 'content-mdx/voyageai'), { recursive: true });
    fs.writeFileSync(path.join(target, 'content-mdx/voyageai/old.mdx'), '# Viejo');
    const outDir = path.join(base, 'out', 'plan');
    return { source, target, outDir, read: (name: string) => fs.readFileSync(path.join(outDir, name), 'utf8') };
  }

  async function run(argv: string[]) {
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const code = await main(argv);
    const text = (spy: typeof stdout) => spy.mock.calls.map(([chunk]) => String(chunk)).join('');
    return { code, stdout: text(stdout), stderr: text(stderr) };
  }

  it('writes the assignment, the matrix and the summary, and prints a line', async () => {
    const { source, target, outDir, read } = setup();
    const { code, stdout } = await run(['plan', '--source', source, '--target', target, '--scope', 'voyageai', '--out-dir', outDir]);
    expect(code).toBe(0);
    expect(stdout).toBe('planned translate=2 (0.0 MB) copy=1 remove=1 unchanged=0 shards=1\n');
    const assignment = JSON.parse(read('assignment.json'));
    expect(assignment.shards[0].translate).toEqual(['content-mdx/voyageai/guide.mdx', 'content-mdx/voyageai/index.mdx']);
    expect(assignment.shards[0].remove).toEqual(['content-mdx/voyageai/old.mdx']);
    expect(JSON.parse(read('matrix.json')).include.map((m: { index: string }) => m.index)).toEqual(['001']);
    expect(read('summary.md')).toContain('- To translate: 2 files');
  });

  it('plans the whole tree for an empty scope', async () => {
    const { source, target, outDir, read } = setup();
    const { code } = await run(['plan', '--source', source, '--target', target, '--scope', '', '--out-dir', outDir]);
    expect(code).toBe(0);
    expect(JSON.parse(read('assignment.json')).scopes).toEqual([]);
  });

  it('writes no shards when there is nothing to do', async () => {
    const { source, target, outDir, read } = setup();
    fs.rmSync(path.join(source, 'content-mdx/voyageai'), { recursive: true });
    fs.rmSync(path.join(target, 'content-mdx/voyageai'), { recursive: true });
    fs.mkdirSync(path.join(source, 'content-mdx/voyageai'), { recursive: true });
    const { stdout } = await run(['plan', '--source', source, '--target', target, '--scope', 'voyageai', '--out-dir', outDir]);
    expect(stdout).toMatch(/shards=0$/m);
    expect(JSON.parse(read('assignment.json')).shards).toEqual([]);
  });

  it('requires --source and --target', async () => {
    await expect(main(['plan', '--scope', '', '--out-dir', '/tmp/x'])).rejects.toThrow(/--source and --target are required/);
  });

  it('runs the shard of the assignment with sync --plan', async () => {
    const { source, target, outDir, read } = setup();
    await run(['plan', '--source', source, '--target', target, '--scope', 'voyageai', '--out-dir', outDir]);
    const shard = JSON.parse(read('assignment.json')).shards[0];

    const { code, stdout } = await run([
      'sync', '--source', source, '--target', target, '--backend', 'stub',
      '--plan', path.join(outDir, 'assignment.json'), '--shard', '1',
    ]);
    expect(code).toBe(0);
    expect(stdout).toMatch(
      new RegExp(`^translated=${shard.translate.length} copied=${shard.copy.length} removed=${shard.remove.length} failed=0$`, 'm'),
    );
    for (const rel of shard.translate) expect(fs.existsSync(path.join(target, rel))).toBe(true);
    expect(fs.existsSync(path.join(target, 'content-mdx/voyageai/old.mdx'))).toBe(false);
  });
});

describe('tocOptions', () => {
  const base = { source: '/src', target: '/dst' };

  it('defaults to the Spanish locale, incremental mode and a real run', () => {
    expect(tocOptions(base)).toEqual({
      sourceRoot: '/src',
      targetRoot: '/dst',
      locale: 'es',
      mode: 'incremental',
      dryRun: false,
    });
  });

  it('takes the locale, mode, backend, model and dry run', () => {
    expect(
      tocOptions({ ...base, locale: 'ja-jp', mode: 'full', backend: 'stub', model: 'm', 'dry-run': true }),
    ).toMatchObject({ locale: 'ja-jp', mode: 'full', backend: 'stub', model: 'm', dryRun: true });
  });

  it('rejects a bad mode or backend', () => {
    expect(() => tocOptions({ ...base, mode: 'sometimes' })).toThrow(/--mode must be incremental or full/);
    expect(() => tocOptions({ ...base, backend: 'nope' })).toThrow(/--backend must be one of/);
  });
});

describe('main toc', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function runCli(
    toc: string | undefined,
    extra: string[] = [],
  ): Promise<{ code: number; stdout: string; stderr: string; target: string }> {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-toc-'));
    const source = path.join(base, 'source');
    const target = path.join(base, 'target');
    fs.mkdirSync(path.join(source, 'content-mdx/voyageai'), { recursive: true });
    fs.writeFileSync(path.join(source, 'content-mdx/voyageai/index.mdx'), '# Hello');
    if (toc !== undefined) {
      fs.mkdirSync(path.join(source, 'table-of-contents'), { recursive: true });
      fs.writeFileSync(path.join(source, TOC_PATH), toc);
    }
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const code = await main(['toc', '--source', source, '--target', target, '--backend', 'stub', ...extra]);
    const text = (spy: typeof stdout) => spy.mock.calls.map(([chunk]) => String(chunk)).join('');
    return { code, stdout: text(stdout), stderr: text(stderr), target };
  }

  it('translates the TOC and prints the toc and usage lines', async () => {
    const { code, stdout, stderr, target } = await runCli(JSON.stringify([{ label: 'Get Started' }, { label: 'find' }]));
    expect(code).toBe(0);
    expect(stdout).toMatch(/^toc: translated=1 reused=0 removed=0 failed=0$/m);
    expect(stdout).toMatch(/^usage: calls=\d+ input=\d+ output=\d+ cost=unpriced$/m);
    expect(stdout).not.toMatch(/^translated=/m);
    expect(stderr).toBe('');
    expect(fs.existsSync(path.join(target, TOC_PATH))).toBe(true);
    expect(fs.existsSync(path.join(target, 'content-mdx'))).toBe(false);
  });

  it('says so when the source has no TOC', async () => {
    const { code, stdout } = await runCli(undefined);
    expect(code).toBe(0);
    expect(stdout).toBe(`toc: skipped (the source has no ${TOC_PATH})\n`);
  });

  it('writes nothing on a dry run', async () => {
    const { code, target } = await runCli(JSON.stringify([{ label: 'Get Started' }]), ['--dry-run']);
    expect(code).toBe(0);
    expect(fs.existsSync(path.join(target, TOC_PATH))).toBe(false);
  });

  it('prints a FAIL line and exits 1 for an unreadable TOC', async () => {
    const { code, stderr } = await runCli('{}');
    expect(code).toBe(1);
    expect(stderr).toBe(`FAIL ${TOC_PATH}: ${TOC_PATH} must be a JSON array of TOC items\n`);
  });

  it('requires --source and --target', async () => {
    await expect(main(['toc', '--source', '/src'])).rejects.toThrow(/--source and --target are required/);
  });
});

describe('main merge-manifest', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const entry = (sha: string) => ({
    sourceSha256: sha,
    translatedAt: '2026-12-14T00:00:00Z',
    provider: 'stub',
    model: null,
  });
  const manifest = (files: Record<string, ReturnType<typeof entry>>) => ({
    sourceRepository: '10gen/docs-mdx-en-us',
    sourceCommit: 'abc',
    targetLocale: 'es',
    files,
  });

  function setup(base: object | null, shards: object[]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-'));
    const target = path.join(dir, 'target');
    fs.mkdirSync(target);
    if (base) fs.writeFileSync(path.join(target, 'translation-manifest.json'), JSON.stringify(base));
    const shardFiles = shards.map((shard, i) => {
      const file = path.join(dir, `shard-${i}.json`);
      fs.writeFileSync(file, JSON.stringify(shard));
      return file;
    });
    return { target, shardFiles };
  }

  async function run(args: string[]) {
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const code = await main(['merge-manifest', ...args]);
    return { code, stdout: stdout.mock.calls.map(([chunk]) => String(chunk)).join('') };
  }

  it('folds the shard manifests into the target manifest and prints a summary', async () => {
    const { target, shardFiles } = setup(manifest({ 'content-mdx/c/i.mdx': entry('c1') }), [
      manifest({ 'content-mdx/c/i.mdx': entry('c1'), 'content-mdx/a/i.mdx': entry('a1') }),
      manifest({ 'content-mdx/c/i.mdx': entry('c1'), 'content-mdx/b/i.mdx': entry('b1') }),
    ]);
    const { code, stdout } = await run(['--target', target, '--locale', 'es', '--shards', shardFiles.join(',')]);
    expect(code).toBe(0);
    expect(stdout).toBe('merged shards=2 added=2 changed=0 removed=0\n');
    const merged = JSON.parse(fs.readFileSync(path.join(target, 'translation-manifest.json'), 'utf8'));
    expect(Object.keys(merged.files).sort()).toEqual([
      'content-mdx/a/i.mdx',
      'content-mdx/b/i.mdx',
      'content-mdx/c/i.mdx',
    ]);
  });

  it('skips a shard whose manifest has no changes and says so', async () => {
    const base = manifest({ 'content-mdx/c/i.mdx': entry('c1') });
    const finished = {
      ...manifest({ 'content-mdx/c/i.mdx': entry('c1'), 'content-mdx/a/i.mdx': entry('a1') }),
      sourceCommit: 'def',
    };
    const { target, shardFiles } = setup(base, [finished, base]);
    const { code, stdout } = await run(['--target', target, '--locale', 'es', '--shards', shardFiles.join(',')]);
    expect(code).toBe(0);
    expect(stdout).toBe('merged shards=2 added=1 changed=0 removed=0 unchanged=1\n');
    const merged = JSON.parse(fs.readFileSync(path.join(target, 'translation-manifest.json'), 'utf8'));
    expect(merged.sourceCommit).toBe('def');
    expect(Object.keys(merged.files).sort()).toEqual(['content-mdx/a/i.mdx', 'content-mdx/c/i.mdx']);
  });

  it('creates the target manifest when the locale repo has none yet', async () => {
    const { target, shardFiles } = setup(null, [manifest({ 'content-mdx/a/i.mdx': entry('a1') })]);
    await run(['--target', target, '--locale', 'es', '--shards', shardFiles[0]!]);
    const merged = JSON.parse(fs.readFileSync(path.join(target, 'translation-manifest.json'), 'utf8'));
    expect(merged.targetLocale).toBe('es');
    expect(Object.keys(merged.files)).toEqual(['content-mdx/a/i.mdx']);
  });

  it('requires --target, --locale and --shards', async () => {
    const message = /--target, --locale and --shards/;
    await expect(main(['merge-manifest', '--target', '/x', '--locale', 'es'])).rejects.toThrow(message);
    await expect(main(['merge-manifest', '--locale', 'es', '--shards', 'a.json'])).rejects.toThrow(message);
    await expect(main(['merge-manifest', '--target', '/x', '--shards', 'a.json'])).rejects.toThrow(message);
  });

  it('rejects shards for another locale than the one it was asked to merge into', async () => {
    const { target, shardFiles } = setup(null, [manifest({ 'content-mdx/a/i.mdx': entry('a1') })]);
    await expect(
      main(['merge-manifest', '--target', target, '--locale', 'ko-kr', '--shards', shardFiles[0]!]),
    ).rejects.toThrow(/is for locale "es", but the target is "ko-kr"/);
  });

  it('rejects a target manifest for another locale', async () => {
    const { target, shardFiles } = setup({ ...manifest({}), targetLocale: 'ja-jp' }, [manifest({})]);
    await expect(
      main(['merge-manifest', '--target', target, '--locale', 'es', '--shards', shardFiles[0]!]),
    ).rejects.toThrow(/is for locale "ja-jp", not "es"/);
  });

  it('names the shard file that is not a manifest', async () => {
    const { target, shardFiles } = setup(null, [{ not: 'a manifest' }]);
    await expect(
      main(['merge-manifest', '--target', target, '--locale', 'es', '--shards', shardFiles[0]!]),
    ).rejects.toThrow(`${shardFiles[0]} is not a translation manifest`);
  });

  it('fails, naming both shard files, when two shards changed the same key', async () => {
    const { target, shardFiles } = setup(null, [
      manifest({ 'content-mdx/a/i.mdx': entry('first') }),
      manifest({ 'content-mdx/a/i.mdx': entry('second') }),
    ]);
    await expect(
      main(['merge-manifest', '--target', target, '--locale', 'es', '--shards', shardFiles.join(',')]),
    ).rejects.toThrow(`${shardFiles[0]} and ${shardFiles[1]} both changed content-mdx/a/i.mdx`);
    expect(fs.existsSync(path.join(target, 'translation-manifest.json'))).toBe(false);
  });
});
