const LEADING_PUNCTUATION = /^[("'“‘]+/;
const TRAILING_PUNCTUATION = /[,;:!?"'”’]+$/;

function stripPunctuation(token: string): string {
  let core = token.replace(LEADING_PUNCTUATION, '').replace(TRAILING_PUNCTUATION, '');
  if (core.endsWith(')') && !core.includes('(')) core = core.slice(0, -1);
  return core;
}

export function isIdentifierToken(token: string): boolean {
  if (token.length === 0) return false;
  return (
    token.startsWith('$') ||
    /^`[^`]+`$/.test(token) ||
    /^[\w.$]+\(\)$/.test(token) ||
    /^--?[a-z]/.test(token) ||
    /\w_\w|^_\w/.test(token) ||
    /\w\.\w/.test(token) ||
    /^[a-z]+[A-Z0-9]\w*$/.test(token)
  );
}

/**
 * The TOC is title-cased, so a label written entirely in lowercase is a
 * command, CLI subcommand, operator, or tool name (`find`, `atlas api`).
 */
export function isIdentifierLabel(label: string): boolean {
  const trimmed = label.trim();
  if (trimmed.length === 0) return false;
  if (/^[a-z0-9][a-z0-9-]*( [a-z0-9][a-z0-9-]*)*$/.test(trimmed)) return true;
  return trimmed.split(/\s+/).every(isIdentifierToken);
}

export function identifierTerms(label: string): string[] {
  const terms = new Set<string>();
  for (const token of label.trim().split(/\s+/)) {
    const core = stripPunctuation(token);
    if (isIdentifierToken(core)) terms.add(core);
  }
  return [...terms];
}
