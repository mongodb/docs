import fs from 'node:fs';
import path from 'node:path';
import { collectFiles, isTranslatable, isUnderNamedDir, parseScope, scopeRoot } from './detect.js';
import { MANIFEST_FILENAME, emptyManifest, readManifest, sha256File } from './manifest.js';
import { TOC_MEMORY_PATH, TOC_PATH, collectStrings, readMemory, type TocItem } from './toc.js';
import { isIdentifierLabel } from './toc-identifiers.js';

export const PAGE_STATUSES = ['ok', 'pending', 'stale', 'untracked', 'missing'] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];

export interface StatusOptions {
  /** The English tree at the baseline. */
  sourceRoot: string;
  /** The English tree at its tip, when the baseline is an older commit. Enables `pending`. */
  headRoot?: string;
  targetRoot: string;
  locale: string;
  scopes: string[];
  exclude: string[];
  /** Directories the sync copies in English, such as `upcoming`. Their files are checked like assets. */
  englishOnly?: string[];
}

export interface GroupCounts {
  pages: number;
  ok: number;
  pending: number;
  stale: number;
  untracked: number;
  missing: number;
  orphaned: number;
  assetsMissing: number;
  assetsDrift: number;
}

export interface TocStatus {
  status: 'no-source' | 'checked';
  strings: number;
  untranslated: string[];
}

export interface StatusReport {
  locale: string;
  /** Empty means the whole content-mdx/ tree. The TOC check always covers the whole site. */
  scopes: string[];
  groups: Record<string, GroupCounts>;
  totals: GroupCounts;
  /** Every file that needs attention. `ok` pages are only counted, since there are tens of thousands. */
  files: Record<Exclude<PageStatus, 'ok'> | 'orphaned' | 'assetsMissing' | 'assetsDrift', string[]>;
  toc: TocStatus;
}

const emptyCounts = (): GroupCounts => ({
  pages: 0,
  ok: 0,
  pending: 0,
  stale: 0,
  untracked: 0,
  missing: 0,
  orphaned: 0,
  assetsMissing: 0,
  assetsDrift: 0,
});

/**
 * A versioned docset has a `_site.json` in each version directory and none at
 * its own root, so pages group by `docset/version`; any other docset groups by
 * its name.
 */
function groupResolver(roots: string[]): (rel: string) => string {
  const cache = new Map<string, boolean>();
  return (rel) => {
    const [, docset = '', second] = rel.split('/');
    let unversioned = cache.get(docset);
    if (unversioned === undefined) {
      unversioned = roots.some((root) => fs.existsSync(path.join(root, 'content-mdx', docset, '_site.json')));
      cache.set(docset, unversioned);
    }
    const isFileAtDocsetRoot = rel.split('/').length === 3;
    return unversioned || isFileAtDocsetRoot || second === undefined ? docset : `${docset}/${second}`;
  };
}

function checkScopes(options: StatusOptions): void {
  for (const scope of options.scopes) {
    const { dir } = parseScope(scope);
    const excluded = dir.split('/')[1];
    if (excluded !== undefined && options.exclude.includes(excluded)) {
      throw new Error(`Scope "${scope}" is under "${excluded}", which --exclude skips. Pass --exclude "" to include it.`);
    }
    const roots = [options.sourceRoot, options.headRoot, options.targetRoot].filter((r): r is string => !!r);
    if (!roots.some((root) => fs.existsSync(scopeRoot(root, dir)))) {
      throw new Error(`Scope "${scope}" is in neither the source nor the target. Check --scope for a typo.`);
    }
  }
}

export function checkToc(sourceRoot: string, targetRoot: string): TocStatus {
  const sourceFile = path.join(sourceRoot, TOC_PATH);
  if (!fs.existsSync(sourceFile)) return { status: 'no-source', strings: 0, untranslated: [] };
  const all = new Set<string>();
  collectStrings(JSON.parse(fs.readFileSync(sourceFile, 'utf8')) as TocItem[], all);
  const translatable = [...all].filter((s) => !isIdentifierLabel(s));
  const memory = readMemory(path.join(targetRoot, TOC_MEMORY_PATH));
  return {
    status: 'checked',
    strings: translatable.length,
    untranslated: translatable.filter((s) => !memory.has(s)).sort(),
  };
}

export function buildStatus(options: StatusOptions): StatusReport {
  checkScopes(options);
  const { sourceRoot, headRoot, targetRoot, scopes, exclude, englishOnly = [] } = options;
  const manifest = readManifest(
    path.join(targetRoot, MANIFEST_FILENAME),
    emptyManifest(options.locale, '', null),
  );
  const source = collectFiles(sourceRoot, scopes, exclude);
  const head = headRoot ? collectFiles(headRoot, scopes, exclude) : source;
  const target = collectFiles(targetRoot, scopes, exclude);
  const groupOf = groupResolver([sourceRoot, ...(headRoot ? [headRoot] : []), targetRoot]);

  const groups: Record<string, GroupCounts> = {};
  const files: StatusReport['files'] = {
    pending: [],
    stale: [],
    untracked: [],
    missing: [],
    orphaned: [],
    assetsMissing: [],
    assetsDrift: [],
  };
  const count = (rel: string, key: keyof GroupCounts) => {
    (groups[groupOf(rel)] ??= emptyCounts())[key]++;
  };

  for (const [rel, file] of source) {
    const targetFile = target.get(rel);
    const baselineHash = sha256File(file);
    const headFile = head.get(rel);
    // null when the English deleted the page after the baseline, so a translation
    // of the baseline counts as pending (on its way out), not ok.
    const headHash = headFile === undefined ? null : headFile === file ? baselineHash : sha256File(headFile);

    if (!isTranslatable(rel) || isUnderNamedDir(rel, englishOnly)) {
      if (targetFile === undefined) {
        files.assetsMissing.push(rel);
        count(rel, 'assetsMissing');
      } else {
        const targetHash = sha256File(targetFile);
        if (targetHash !== baselineHash && targetHash !== headHash) {
          files.assetsDrift.push(rel);
          count(rel, 'assetsDrift');
        }
      }
      continue;
    }

    count(rel, 'pages');
    const recorded = manifest.files[rel]?.sourceSha256;
    let status: PageStatus;
    if (targetFile === undefined) status = 'missing';
    else if (recorded === undefined) status = 'untracked';
    else if (recorded === headHash) status = 'ok';
    else if (recorded === baselineHash) status = 'pending';
    else status = 'stale';
    if (status !== 'ok') files[status].push(rel);
    count(rel, status);
  }

  for (const rel of target.keys()) {
    if (source.has(rel) || head.has(rel)) continue;
    files.orphaned.push(rel);
    count(rel, 'orphaned');
  }

  const totals = emptyCounts();
  for (const counts of Object.values(groups)) {
    for (const key of Object.keys(totals) as (keyof GroupCounts)[]) totals[key] += counts[key];
  }
  for (const list of Object.values(files)) list.sort();
  const sortedGroups = Object.fromEntries(Object.keys(groups).sort().map((name) => [name, groups[name]!]));

  return {
    locale: options.locale,
    scopes,
    groups: sortedGroups,
    totals,
    files,
    toc: checkToc(sourceRoot, targetRoot),
  };
}

// Integer arithmetic: Math.floor(0.29 * 100) is 28.
const percent = (part: number, whole: number) => (whole === 0 ? 100 : Math.floor((part * 100) / whole));

export function coverage(counts: GroupCounts): number {
  return percent(counts.pages - counts.missing, counts.pages);
}

export function current(counts: GroupCounts): number {
  return percent(counts.ok + counts.pending, counts.pages);
}

export interface ReportContext {
  sourceRepository: string;
  targetRepository: string;
  baselineCommit: string | null;
  headCommit: string | null;
  targetCommit: string | null;
  asOf: string | null;
}

const LIST_LIMIT = 100;
const short = (sha: string | null) => (sha ? `\`${sha.slice(0, 12)}\`` : 'unknown commit');

export function statusMarkdown(report: StatusReport, ctx: ReportContext): string {
  const showPending = ctx.asOf !== null;
  const lines: string[] = [];
  const baseline = ctx.asOf
    ? `${ctx.sourceRepository} at ${short(ctx.baselineCommit)} (as of ${ctx.asOf}; tip ${short(ctx.headCommit)})`
    : `${ctx.sourceRepository} at ${short(ctx.baselineCommit)} (now)`;
  lines.push(`## Translation status: ${report.locale}`, '');
  lines.push(`${ctx.targetRepository} at ${short(ctx.targetCommit)}, compared with ${baseline}.`, '');
  if (report.scopes.length > 0) lines.push(`Scope: ${report.scopes.map((s) => `\`${s}\``).join(', ')}.`, '');
  lines.push(
    '**Coverage** is the share of English pages that have a file in the locale repo. ' +
      '**Current** is the share whose translation matches the English' +
      (showPending ? ' at the baseline or at the tip.' : '.'),
    '',
  );

  const header = ['Docset', 'Pages', 'OK', 'Missing', ...(showPending ? ['Pending'] : []), 'Stale', 'Untracked', 'Orphaned', 'Assets missing', 'Assets differ', 'Coverage', 'Current'];
  const row = (name: string, c: GroupCounts) => [
    name,
    c.pages,
    c.ok,
    c.missing,
    ...(showPending ? [c.pending] : []),
    c.stale,
    c.untracked,
    c.orphaned,
    c.assetsMissing,
    c.assetsDrift,
    `${coverage(c)}%`,
    `${current(c)}%`,
  ];
  lines.push(`| ${header.join(' | ')} |`, `|${header.map((_, i) => (i === 0 ? ' --- ' : ' ---: ')).join('|')}|`);
  for (const [name, counts] of Object.entries(report.groups)) lines.push(`| ${row(name, counts).join(' | ')} |`);
  lines.push(`| ${row('**Total**', report.totals).join(' | ')} |`, '');

  lines.push(
    '**Statuses**',
    '',
    '- **Pages**: English `.mdx` pages and `_references.json` files. Assets are not counted as pages.',
    '- **OK**: the translation was made from the current English page.',
    '- **Missing**: the locale repo has no file for the page. It was never translated, or its first translation failed.',
    ...(showPending
      ? ['- **Pending**: the translation matches the English as of the baseline, but the English has changed or deleted the page since.']
      : []),
    showPending
      ? '- **Stale**: the locale repo has the page, but it was translated from a version of the English page other than the baseline or the tip. A retranslation that failed also shows up here.'
      : '- **Stale**: the locale repo has the page, but it was translated from an older version of the English page. A retranslation that failed also shows up here.',
    '- **Untracked**: the locale repo has the page, but the translation manifest has no record of it, so its age is unknown.',
    '- **Orphaned**: the file is in the locale repo but not in English, usually because the English page was deleted or renamed. The next sync of that folder removes it.',
    '- **Assets missing**: an image or other non-page file in English has no copy in the locale repo.',
    '- **Assets differ**: the locale repo\'s copy of an asset is not identical to the English one.',
    '',
  );

  const { toc } = report;
  const tocScope = report.scopes.length > 0 ? ' This covers the whole site; the scope does not apply to it.' : '';
  lines.push(
    toc.status === 'no-source'
      ? `**Table of contents:** the English repo has no \`${TOC_PATH}\`.`
      : `**Table of contents:** ${toc.strings - toc.untranslated.length} of ${toc.strings} strings translated, ${toc.untranslated.length} untranslated.${tocScope}`,
    '',
  );

  const sections: [string, string[]][] = [
    ['Missing pages', report.files.missing],
    ['Stale pages', report.files.stale],
    ['Untracked pages', report.files.untracked],
    ...(showPending ? ([['Pending pages', report.files.pending]] as [string, string[]][]) : []),
    ['Orphaned files', report.files.orphaned],
    ['Missing assets', report.files.assetsMissing],
    ['Assets that differ', report.files.assetsDrift],
    ['Untranslated TOC strings', toc.untranslated],
  ];
  for (const [title, list] of sections) {
    if (list.length === 0) continue;
    lines.push(`<details><summary>${title} (${list.length})</summary>`, '', '```');
    lines.push(...list.slice(0, LIST_LIMIT));
    lines.push('```', '');
    if (list.length > LIST_LIMIT) lines.push(`The first ${LIST_LIMIT} are shown; \`status.json\` lists all ${list.length}.`, '');
    lines.push('</details>', '');
  }
  return `${lines.join('\n')}\n`;
}
