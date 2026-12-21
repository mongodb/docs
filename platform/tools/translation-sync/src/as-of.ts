import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function git(repo: string, args: string[], env: Record<string, string> = {}): string {
  return execFileSync('git', ['-C', repo, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...env },
  }).trim();
}

/** The team works in New York, so dates and times typed without an offset are read there, EST or EDT as the day falls. */
export const AS_OF_TIME_ZONE = 'America/New_York';

/** The checked-out commit of a clone, or null when the folder is not a Git work tree. */
export function headCommit(repo: string): string | null {
  try {
    return git(repo, ['rev-parse', 'HEAD']);
  } catch {
    return null;
  }
}

const TIMESTAMP = /^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * Git's date parser accepts nearly anything and fills a bare date with the
 * current time of day, so the same date would pick a different commit
 * depending on when it ran. Dates are checked strictly here and returned in a
 * form git reads exactly: a bare date means the end of that day, and a date or
 * time without an offset is local to AS_OF_TIME_ZONE when git reads it.
 */
export function parseAsOfDate(asOf: string): string | null {
  if (!/^\d{4}-/.test(asOf)) return null;
  const match = TIMESTAMP.exec(asOf);
  const day = match?.[1];
  const midnight = new Date(`${day}T00:00:00Z`);
  const realDay = day !== undefined && !Number.isNaN(midnight.getTime()) && midnight.toISOString().startsWith(day);
  if (!match || !realDay || Number.isNaN(Date.parse(asOf))) {
    throw new Error(
      `--as-of "${asOf}" is not a valid date. Use YYYY-MM-DD, or YYYY-MM-DDTHH:MM such as 2026-12-01T18:00 (New York time).`,
    );
  }
  const [, , time, , offset] = match;
  if (time === undefined) return `${day} 23:59:59`;
  return offset === undefined ? `${day} ${time.slice(1)}` : asOf;
}

/**
 * Resolves `--as-of` to a commit of the clone: a date or timestamp picks the
 * last commit on the checked-out branch at or before it, and anything else is
 * read as a commit or ref.
 */
export function resolveAsOf(repo: string, asOf: string): string {
  const date = parseAsOfDate(asOf);
  if (date !== null) {
    const sha = git(repo, ['rev-list', '-1', '--first-parent', `--before=${date}`, 'HEAD'], { TZ: AS_OF_TIME_ZONE });
    if (!sha) {
      throw new Error(
        `The source clone has no commit at or before ${asOf}. If it is a shallow clone, fetch more history.`,
      );
    }
    return sha;
  }
  try {
    return git(repo, ['rev-parse', '--verify', '--quiet', `${asOf}^{commit}`]);
  } catch {
    throw new Error(`--as-of "${asOf}" is not a commit in the source clone, or a date (YYYY-MM-DD).`);
  }
}

/** Checks `commit` out in a temporary worktree of `repo` for the length of `fn`. */
export function withWorktree<T>(repo: string, commit: string, fn: (dir: string) => T): T {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'status-as-of-'));
  const dir = path.join(parent, 'tree');
  try {
    git(repo, ['worktree', 'add', '--detach', '--quiet', dir, commit]);
    try {
      return fn(dir);
    } finally {
      git(repo, ['worktree', 'remove', '--force', dir]);
    }
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
}
