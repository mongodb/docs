import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAsOfDate, resolveAsOf, withWorktree } from './as-of.js';
import { runStatusCommand } from './cli.js';
import { MANIFEST_FILENAME, sha256File, writeManifest } from './manifest.js';
import { buildStatus, coverage, current, statusMarkdown, type ReportContext } from './status.js';
import type { Manifest } from './types.js';

function write(root: string, rel: string, body: string): string {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, body);
  return p;
}

/** Records `rel` in the target manifest as translated from `body`. */
function translated(manifest: Manifest, sourceRoot: string, rel: string): void {
  manifest.files[rel] = {
    sourceSha256: sha256File(path.join(sourceRoot, rel)),
    translatedAt: '2026-12-01T00:00:00.000Z',
    provider: 'stub',
    model: null,
  };
}

function fixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'status-'));
  const sourceRoot = path.join(base, 'source');
  const targetRoot = path.join(base, 'target');
  const manifest: Manifest = { sourceRepository: 'src', sourceCommit: null, targetLocale: 'es', files: {} };

  write(sourceRoot, 'content-mdx/atlas/_site.json', '{}');
  write(sourceRoot, 'content-mdx/atlas/ok.mdx', '# OK');
  write(sourceRoot, 'content-mdx/atlas/stale.mdx', '# Old');
  write(sourceRoot, 'content-mdx/atlas/missing.mdx', '# Missing');
  write(sourceRoot, 'content-mdx/atlas/untracked.mdx', '# Untracked');
  write(sourceRoot, 'content-mdx/atlas/images/a.png', 'PNG');
  write(sourceRoot, 'content-mdx/atlas/images/b.png', 'PNG-B');
  write(sourceRoot, 'content-mdx/atlas/guides/deep.mdx', '# Deep');
  write(sourceRoot, 'content-mdx/manual/v8.0/_site.json', '{}');
  write(sourceRoot, 'content-mdx/manual/v8.0/index.mdx', '# Manual');
  write(sourceRoot, 'content-mdx/manual/v8.0/_references.json', '{"substitutions":{},"refs":{}}');
  write(sourceRoot, 'content-mdx/manual/upcoming/index.mdx', '# Upcoming');

  for (const rel of ['ok.mdx', 'stale.mdx', 'guides/deep.mdx']) translated(manifest, sourceRoot, `content-mdx/atlas/${rel}`);
  translated(manifest, sourceRoot, 'content-mdx/manual/v8.0/index.mdx');
  translated(manifest, sourceRoot, 'content-mdx/atlas/missing.mdx');
  write(sourceRoot, 'content-mdx/atlas/stale.mdx', '# New');

  write(targetRoot, 'content-mdx/atlas/_site.json', '{}');
  write(targetRoot, 'content-mdx/atlas/ok.mdx', '# Bien');
  write(targetRoot, 'content-mdx/atlas/stale.mdx', '# Viejo');
  write(targetRoot, 'content-mdx/atlas/untracked.mdx', '# ?');
  write(targetRoot, 'content-mdx/atlas/images/b.png', 'DIFFERENT');
  write(targetRoot, 'content-mdx/atlas/guides/deep.mdx', '# Profundo');
  write(targetRoot, 'content-mdx/atlas/gone.mdx', '# Gone');
  write(targetRoot, 'content-mdx/manual/v8.0/_site.json', '{}');
  write(targetRoot, 'content-mdx/manual/v8.0/index.mdx', '# Manual es');
  writeManifest(path.join(targetRoot, MANIFEST_FILENAME), manifest);

  return { sourceRoot, targetRoot, manifest };
}

const ctx: ReportContext = {
  sourceRepository: '10gen/docs-mdx-en-us',
  targetRepository: '10gen/docs-mdx-es',
  baselineCommit: 'a'.repeat(40),
  headCommit: 'a'.repeat(40),
  targetCommit: 'b'.repeat(40),
  asOf: null,
};

describe('buildStatus', () => {
  it('classifies every page and asset against the English', () => {
    const { sourceRoot, targetRoot } = fixture();
    const report = buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] });

    expect(report.totals.ok).toBe(3);
    expect(report.files).not.toHaveProperty('ok');
    expect(report.files.stale).toEqual(['content-mdx/atlas/stale.mdx']);
    expect(report.files.untracked).toEqual(['content-mdx/atlas/untracked.mdx']);
    expect(report.files.missing).toEqual([
      'content-mdx/atlas/missing.mdx',
      'content-mdx/manual/v8.0/_references.json',
    ]);
    expect(report.files.pending).toEqual([]);
    expect(report.files.orphaned).toEqual(['content-mdx/atlas/gone.mdx']);
    expect(report.files.assetsMissing).toEqual(['content-mdx/atlas/images/a.png']);
    expect(report.files.assetsDrift).toEqual(['content-mdx/atlas/images/b.png']);
  });

  it('groups unversioned docsets by name and versioned ones by version, skipping excluded versions', () => {
    const { sourceRoot, targetRoot } = fixture();
    const report = buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] });

    expect(Object.keys(report.groups)).toEqual(['atlas', 'manual/v8.0']);
    expect(report.groups.atlas).toMatchObject({ pages: 5, ok: 2, stale: 1, untracked: 1, missing: 1, orphaned: 1 });
    expect(report.groups['manual/v8.0']).toMatchObject({ pages: 2, ok: 1, missing: 1 });
    expect(report.totals).toMatchObject({ pages: 7, ok: 3, missing: 2 });
  });

  it('includes an excluded directory when the exclude list is empty', () => {
    const { sourceRoot, targetRoot } = fixture();
    const report = buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: [] });
    expect(report.files.missing).toContain('content-mdx/manual/upcoming/index.mdx');
    expect(Object.keys(report.groups)).toContain('manual/upcoming');
  });

  it('checks English-only directories as copies, not pages', () => {
    const { sourceRoot, targetRoot } = fixture();
    write(sourceRoot, 'content-mdx/manual/upcoming/copied.mdx', '# Copied');
    write(targetRoot, 'content-mdx/manual/upcoming/copied.mdx', '# Copied');
    write(sourceRoot, 'content-mdx/manual/upcoming/changed.mdx', '# New');
    write(targetRoot, 'content-mdx/manual/upcoming/changed.mdx', '# Old');
    const report = buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: [], englishOnly: ['upcoming'] });

    expect(report.groups['manual/upcoming']).toMatchObject({ pages: 0, untracked: 0, assetsMissing: 1, assetsDrift: 1 });
    expect(report.files.assetsMissing).toContain('content-mdx/manual/upcoming/index.mdx');
    expect(report.files.assetsDrift).toContain('content-mdx/manual/upcoming/changed.mdx');
  });

  it('limits the check to the scopes', () => {
    const { sourceRoot, targetRoot } = fixture();
    const report = buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: ['manual/v8.0'], exclude: ['upcoming'] });
    expect(Object.keys(report.groups)).toEqual(['manual/v8.0']);
  });

  it('rejects a scope in neither tree and a scope under an excluded directory', () => {
    const { sourceRoot, targetRoot } = fixture();
    const run = (scopes: string[]) => () =>
      buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes, exclude: ['upcoming'] });
    expect(run(['atlsa'])).toThrow(/neither the source nor the target/);
    expect(run(['manual/upcoming'])).toThrow(/--exclude skips/);
  });

  it('marks a page pending when it matches the baseline but the English changed since', () => {
    const { sourceRoot, targetRoot } = fixture();
    const headRoot = path.join(path.dirname(sourceRoot), 'head');
    fs.cpSync(sourceRoot, headRoot, { recursive: true });
    write(headRoot, 'content-mdx/atlas/ok.mdx', '# OK, edited after the baseline');
    write(headRoot, 'content-mdx/atlas/added-later.mdx', '# New');
    write(targetRoot, 'content-mdx/atlas/added-later.mdx', '# Nuevo');

    const report = buildStatus({ sourceRoot, headRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] });
    expect(report.files.pending).toEqual(['content-mdx/atlas/ok.mdx']);
    expect(report.files.orphaned).toEqual(['content-mdx/atlas/gone.mdx']);
    expect(report.groups.atlas!.pages).toBe(5);
  });

  it('marks a page pending, not ok, when the English deleted it after the baseline', () => {
    const { sourceRoot, targetRoot } = fixture();
    const headRoot = path.join(path.dirname(sourceRoot), 'head');
    fs.cpSync(sourceRoot, headRoot, { recursive: true });
    fs.rmSync(path.join(headRoot, 'content-mdx/atlas/ok.mdx'));

    const report = buildStatus({ sourceRoot, headRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] });
    expect(report.files.pending).toEqual(['content-mdx/atlas/ok.mdx']);
    expect(report.groups.atlas!.ok).toBe(1);
  });

  it('reports untranslated TOC strings, leaving out labels that are never translated', () => {
    const { sourceRoot, targetRoot } = fixture();
    write(
      sourceRoot,
      'table-of-contents/toc.json',
      JSON.stringify([{ label: 'Get Started', items: [{ label: 'Create a Cluster ', subTitle: 'Atlas' }, { label: '$lookup' }] }]),
    );
    write(targetRoot, 'table-of-contents/toc-strings.json', JSON.stringify({ 'Get Started': 'Empezar' }));

    const { toc } = buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: [] });
    expect(toc).toEqual({ status: 'checked', strings: 3, untranslated: ['Atlas', 'Create a Cluster'] });
  });

  it('notes when the English repo has no TOC', () => {
    const { sourceRoot, targetRoot } = fixture();
    expect(buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: [] }).toc.status).toBe('no-source');
  });
});

describe('coverage and current', () => {
  const counts = { pages: 10, ok: 4, pending: 1, stale: 2, untracked: 1, missing: 2, orphaned: 0, assetsMissing: 0, assetsDrift: 0 };

  it('count stale and untracked pages as covered but not current', () => {
    expect(coverage(counts)).toBe(80);
    expect(current(counts)).toBe(50);
  });

  it('give exact whole percentages, which floating point would floor one too low', () => {
    expect(coverage({ ...counts, pages: 100, missing: 71 })).toBe(29);
    expect(current({ ...counts, pages: 100, ok: 57, pending: 0 })).toBe(57);
    expect(coverage({ ...counts, pages: 0, missing: 0 })).toBe(100);
  });
});

describe('statusMarkdown', () => {
  it('shows a row per docset, the TOC, and the file lists, with no pending column for now', () => {
    const { sourceRoot, targetRoot } = fixture();
    const md = statusMarkdown(
      buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] }),
      ctx,
    );
    expect(md).toContain('(now)');
    expect(md).toContain('| atlas | 5 | 2 | 1 | 1 | 1 | 1 | 1 | 1 | 80% | 40% |');
    expect(md).toContain('| Docset | Pages | OK | Missing | Stale | Untracked | Orphaned |');
    expect(md).toContain('| manual/v8.0 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 50% | 50% |');
    expect(md).not.toContain('Pending');
    expect(md).toContain('- **Orphaned**: the file is in the locale repo but not in English');
    expect(md).toContain('<details><summary>Missing pages (2)</summary>');
    expect(md).toContain('the English repo has no `table-of-contents/toc.json`');
  });

  it('adds the pending column and the baseline when --as-of was given', () => {
    const { sourceRoot, targetRoot } = fixture();
    const md = statusMarkdown(
      buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] }),
      { ...ctx, asOf: '2026-12-01', headCommit: 'c'.repeat(40) },
    );
    expect(md).toContain('| OK | Missing | Pending | Stale |');
    expect(md).toContain('- **Pending**: the translation matches the English as of the baseline');
    expect(md).toContain('as of 2026-12-01; tip `cccccccccccc`');
  });

  it('names the scope and says the TOC check is site-wide when scoped', () => {
    const { sourceRoot, targetRoot } = fixture();
    write(sourceRoot, 'table-of-contents/toc.json', JSON.stringify([{ label: 'Get Started' }]));
    const scoped = (scopes: string[]) =>
      statusMarkdown(buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes, exclude: ['upcoming'] }), ctx);
    expect(scoped(['atlas'])).toContain('Scope: `atlas`.');
    expect(scoped(['atlas'])).toContain('This covers the whole site; the scope does not apply to it.');
    expect(scoped([])).not.toContain('Scope:');
    expect(scoped([])).not.toContain('the scope does not apply');
  });

  it('shows at most 100 files per list', () => {
    const { sourceRoot, targetRoot } = fixture();
    for (let i = 0; i < 120; i++) write(sourceRoot, `content-mdx/atlas/bulk/p${String(i).padStart(3, '0')}.mdx`, `# ${i}`);
    const md = statusMarkdown(
      buildStatus({ sourceRoot, targetRoot, locale: 'es', scopes: [], exclude: ['upcoming'] }),
      ctx,
    );
    expect(md).toContain('Missing pages (122)');
    expect(md).toContain('`status.json` lists all 122');
  });
});

function gitRepo(): { repo: string; commits: string[] } {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'status-git-'));
  const g = (args: string[], env: Record<string, string> = {}) =>
    execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
  g(['init', '-q', '-b', 'main']);
  g(['config', 'user.email', 'test@example.com']);
  g(['config', 'user.name', 'test']);
  const commits: string[] = [];
  for (const [day, body] of [['2026-12-01', '# One'], ['2026-12-05', '# Two']] as const) {
    write(repo, 'content-mdx/atlas/page.mdx', body);
    write(repo, 'content-mdx/atlas/_site.json', '{}');
    const date = `${day}T12:00:00Z`;
    g(['add', '-A']);
    g(['commit', '-q', '-m', day], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
    commits.push(g(['rev-parse', 'HEAD']));
  }
  return { repo, commits };
}

describe('--as-of', () => {
  it('resolves a date to the last commit at or before it, and a ref to its commit', () => {
    const { repo, commits } = gitRepo();
    // The second commit is at 12:00 UTC on 12-05, which is 07:00 in New York.
    expect(resolveAsOf(repo, '2026-12-03')).toBe(commits[0]);
    expect(resolveAsOf(repo, '2026-12-05')).toBe(commits[1]);
    expect(resolveAsOf(repo, '2026-12-05T06:00')).toBe(commits[0]);
    expect(resolveAsOf(repo, '2026-12-05T08:00')).toBe(commits[1]);
    expect(resolveAsOf(repo, '2026-12-05T11:00:00Z')).toBe(commits[0]);
    expect(resolveAsOf(repo, '2026-12-05T13:00:00Z')).toBe(commits[1]);
    expect(resolveAsOf(repo, '2026-12-05T06:30-05:00')).toBe(commits[0]);
    expect(resolveAsOf(repo, 'HEAD~1')).toBe(commits[0]);
    expect(() => resolveAsOf(repo, '2026-11-01')).toThrow(/no commit at or before/);
    expect(() => resolveAsOf(repo, 'nope')).toThrow(/is not a commit/);
  });

  it('ends a summer date at midnight EDT (04:00 UTC), not EST', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'status-git-dst-'));
    const g = (args: string[], env: Record<string, string> = {}) =>
      execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
    g(['init', '-q', '-b', 'main']);
    const shas: string[] = [];
    for (const date of ['2026-07-10T03:30:00Z', '2026-07-10T04:30:00Z']) {
      g(['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', date], {
        GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_DATE: date,
      });
      shas.push(g(['rev-parse', 'HEAD']));
    }
    expect(resolveAsOf(repo, '2026-07-09')).toBe(shas[0]);
  });

  it('reads a bare date as the end of that day and rejects dates that are not real', () => {
    expect(parseAsOfDate('2026-12-05')).toBe('2026-12-05 23:59:59');
    expect(parseAsOfDate('2026-12-05T18:00')).toBe('2026-12-05 18:00');
    expect(parseAsOfDate('2026-12-05T06:00Z')).toBe('2026-12-05T06:00Z');
    expect(parseAsOfDate('2026-12-05T06:00:00-05:00')).toBe('2026-12-05T06:00:00-05:00');
    expect(parseAsOfDate('HEAD~3')).toBeNull();
    expect(parseAsOfDate('27f6b4fa')).toBeNull();
    for (const bad of ['2026-13-45', '2026-02-30', '2026-12-01junk', '2026-12-1']) {
      expect(() => parseAsOfDate(bad)).toThrow(/is not a valid date/);
    }
  });

  it('checks the baseline out in a worktree and removes it afterwards', () => {
    const { repo, commits } = gitRepo();
    let seen = '';
    const dir = withWorktree(repo, commits[0]!, (d) => {
      seen = fs.readFileSync(path.join(d, 'content-mdx/atlas/page.mdx'), 'utf8');
      return d;
    });
    expect(seen).toBe('# One');
    expect(fs.existsSync(path.dirname(dir))).toBe(false);
  });

  it('runs the status command against the baseline and marks later English edits pending', () => {
    const { repo, commits } = gitRepo();
    const targetRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'status-target-'));
    write(targetRoot, 'content-mdx/atlas/_site.json', '{}');
    write(targetRoot, 'content-mdx/atlas/page.mdx', '# Uno');
    const first = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'status-first-')), 'page.mdx');
    fs.writeFileSync(first, '# One');
    writeManifest(path.join(targetRoot, MANIFEST_FILENAME), {
      sourceRepository: 'src',
      sourceCommit: commits[0]!,
      targetLocale: 'es',
      files: {
        'content-mdx/atlas/page.mdx': { sourceSha256: sha256File(first), translatedAt: '', provider: 'stub', model: null },
      },
    });

    const now = JSON.parse(runStatusCommand({ source: repo, target: targetRoot, locale: 'es' }).json);
    expect(now.files.stale).toEqual(['content-mdx/atlas/page.mdx']);
    expect(now.asOf).toBeNull();

    const asOf = JSON.parse(runStatusCommand({ source: repo, target: targetRoot, locale: 'es', 'as-of': '2026-12-02' }).json);
    expect(asOf.baselineCommit).toBe(commits[0]);
    expect(asOf.headCommit).toBe(commits[1]);
    expect(asOf.files.pending).toEqual(['content-mdx/atlas/page.mdx']);
  });
});
