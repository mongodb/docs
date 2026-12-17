/**
 * HTML adapter: splits a page into translatable text units and rebuilds the
 * page from their translations.
 *
 * A unit is one run of text between block-level boundaries, with its inline
 * markup replaced by numbered tokens (`U+E000 T0 U+E001`). Two sentences that
 * differ only in markup (ids, classes, link targets) therefore produce the
 * same unit text, so the translation memory pays for them once.
 */

const ATTRS = `(?:"[^"]*"|'[^']*'|[^>"'])*`;
const NODE = new RegExp(`<!--[\\s\\S]*?-->|<![a-zA-Z]${ATTRS}>|<(/?)([a-zA-Z][a-zA-Z0-9-]*)(${ATTRS})>`, 'g');

/** Elements whose content is not markup. */
const RAW_TEXT = new Set(['script', 'style', 'textarea']);

const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

/** Elements that can sit inside a sentence. Everything else ends a unit. */
const INLINE = new Set([
  'a',
  'abbr',
  'b',
  'bdi',
  'br',
  'cite',
  'code',
  'em',
  'i',
  'img',
  'kbd',
  'mark',
  'q',
  's',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'svg',
  'u',
  'var',
  'wbr',
]);

/** Never translated: code and icons. */
const PROTECTED_TAGS = new Set(['script', 'style', 'textarea', 'svg', 'pre', 'code', 'bdi']);
const NEVER_PROTECT = new Set(['html', 'head', 'body']);

/**
 * What a site wants left untranslated, on top of the defaults: code (`pre`,
 * `code`), scripts, styles, `svg`, `bdi`, `translate="no"` and the
 * `notranslate` class. A protected element is kept whole, children included.
 */
export interface ExtractOptions {
  /** Classes whose elements are never translated, e.g. identifiers a site renders as text. */
  protectedClasses?: string[];
  /** Ids of elements that are never translated, e.g. a shared nav. */
  protectedIds?: string[];
}

export const TOKEN_OPEN = '';
export const TOKEN_CLOSE = '';
export const unitToken = (n: number): string => `${TOKEN_OPEN}T${n}${TOKEN_CLOSE}`;
const ANY_TOKEN = /T(\d+)/g;

type Node =
  | { kind: 'text'; raw: string }
  | { kind: 'other'; raw: string }
  | {
      kind: 'tag';
      raw: string;
      name: string;
      closing: boolean;
      attrs: string;
      selfClosing: boolean;
    };

export function attr(attrs: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs);
  return m ? m[1] ?? m[2] : undefined;
}

export function tokenize(html: string): Node[] {
  const nodes: Node[] = [];
  const re = new RegExp(NODE.source, 'g');
  let cursor = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m.index > cursor) nodes.push({ kind: 'text', raw: html.slice(cursor, m.index) });
    cursor = m.index + m[0].length;
    if (m[2] === undefined) {
      nodes.push({ kind: 'other', raw: m[0] });
      continue;
    }
    const name = m[2].toLowerCase();
    const closing = m[1] === '/';
    const attrs = m[3] ?? '';
    nodes.push({
      kind: 'tag',
      raw: m[0],
      name,
      closing,
      attrs,
      selfClosing: attrs.trimEnd().endsWith('/'),
    });
    if (!closing && RAW_TEXT.has(name)) {
      const end = html.slice(cursor).search(new RegExp(`</${name}\\s*>`, 'i'));
      const stop = end === -1 ? html.length : cursor + end;
      if (stop > cursor) nodes.push({ kind: 'other', raw: html.slice(cursor, stop) });
      cursor = stop;
      re.lastIndex = stop;
    }
  }
  if (cursor < html.length) nodes.push({ kind: 'text', raw: html.slice(cursor) });
  return nodes;
}

interface Rules {
  classes: Set<string>;
  ids: Set<string>;
}

function isProtected(node: Extract<Node, { kind: 'tag' }>, rules: Rules): boolean {
  if (NEVER_PROTECT.has(node.name)) return false;
  if (PROTECTED_TAGS.has(node.name)) return true;
  if (attr(node.attrs, 'translate') === 'no') return true;
  const classes = attr(node.attrs, 'class');
  if (classes !== undefined && classes.split(/\s+/).some((name) => rules.classes.has(name))) return true;
  const id = attr(node.attrs, 'id');
  return id !== undefined && rules.ids.has(id);
}

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
};

export interface Unit {
  /** What is sent for translation and hashed: text with inline markup as tokens. */
  text: string;
  /** The markup behind each token, by token number. */
  tokens: string[];
  /** The original HTML, served when the unit has no valid translation. */
  raw: string;
}

export interface Extracted {
  /** The page as literal HTML interleaved with unit indexes. */
  parts: (string | number)[];
  units: Unit[];
}

type Item = { text: string } | { opaque: string };

function hasWords(text: string): boolean {
  const plain = text.replace(ANY_TOKEN, ' ').trim();
  // A lone URL, path or identifier is not prose.
  return /\p{L}{2}/u.test(plain) && !/^\S*(?:[/_=]|[.:]\S)\S*$/.test(plain);
}

/** Builds the unit text for a run of items, turning markup and unknown entities into tokens. */
function buildUnit(items: Item[]): Unit {
  const tokens: string[] = [];
  let text = '';
  const opaque = (raw: string) => {
    text += unitToken(tokens.length);
    tokens.push(raw);
  };
  for (const item of items) {
    if ('opaque' in item) {
      opaque(item.opaque);
      continue;
    }
    const re = /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g;
    let cursor = 0;
    for (let m = re.exec(item.text); m; m = re.exec(item.text)) {
      text += item.text.slice(cursor, m.index);
      cursor = m.index + m[0].length;
      const ref = m[1]!;
      if (ref.startsWith('#')) {
        const code = ref[1]?.toLowerCase() === 'x' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
        text += String.fromCodePoint(code);
      } else if (Object.hasOwn(NAMED, ref)) {
        text += NAMED[ref];
      } else {
        opaque(m[0]);
      }
    }
    text += item.text.slice(cursor);
  }
  return {
    text: text.replace(/[ \t\r\n]+/g, ' '),
    tokens,
    raw: items.map((item) => ('opaque' in item ? item.opaque : item.text)).join(''),
  };
}

const rawOf = (item: Item): string => ('opaque' in item ? item.opaque : item.text);
const isBlank = (item: Item): boolean => 'opaque' in item || item.text.trim() === '';

/** Splits `html` into literal markup and translatable units. */
export function extract(html: string, options: ExtractOptions = {}): Extracted {
  const rules: Rules = {
    classes: new Set(['notranslate', ...(options.protectedClasses ?? [])]),
    ids: new Set(options.protectedIds),
  };
  const nodes = tokenize(html);
  const parts: (string | number)[] = [];
  const units: Unit[] = [];
  let run: Item[] = [];

  const literal = (raw: string) => {
    if (raw === '') return;
    const last = parts[parts.length - 1];
    if (typeof last === 'string') parts[parts.length - 1] = last + raw;
    else parts.push(raw);
  };

  const flush = () => {
    const items = run;
    run = [];
    // Markup and whitespace at the edges stay literal, so the unit is the sentence alone.
    let start = 0;
    let end = items.length;
    while (start < end && isBlank(items[start]!)) start++;
    while (end > start && isBlank(items[end - 1]!)) end--;
    const core = items.slice(start, end);
    let lead = '';
    let trail = '';
    if (core.length > 0) {
      const first = core[0] as { text: string };
      lead = /^\s*/.exec(first.text)![0];
      core[0] = { text: first.text.slice(lead.length) };
      const last = core[core.length - 1] as { text: string };
      trail = /\s*$/.exec(last.text)![0];
      core[core.length - 1] = {
        text: last.text.slice(0, last.text.length - trail.length),
      };
    }
    const unit = core.length > 0 ? buildUnit(core) : undefined;
    literal(items.slice(0, start).map(rawOf).join('') + lead);
    if (unit && hasWords(unit.text)) {
      parts.push(units.length);
      units.push(unit);
    } else {
      literal(core.map(rawOf).join(''));
    }
    literal(trail + items.slice(end).map(rawOf).join(''));
  };

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    if (node.kind === 'text') {
      run.push({ text: node.raw });
      continue;
    }
    if (node.kind === 'other') {
      run.push({ opaque: node.raw });
      continue;
    }
    const inline = INLINE.has(node.name);
    if (!node.closing && isProtected(node, rules) && !VOID.has(node.name) && !node.selfClosing) {
      // Take the whole element, to its matching close tag, as one opaque piece.
      let depth = 1;
      let j = i + 1;
      for (; j < nodes.length && depth > 0; j++) {
        const next = nodes[j]!;
        if (next.kind !== 'tag' || next.name !== node.name || next.selfClosing) continue;
        depth += next.closing ? -1 : 1;
      }
      const raw = nodes
        .slice(i, j)
        .map((n) => n.raw)
        .join('');
      i = j - 1;
      if (inline) {
        run.push({ opaque: raw });
      } else {
        flush();
        literal(raw);
      }
      continue;
    }
    if (inline) {
      run.push({ opaque: node.raw });
    } else {
      flush();
      literal(node.raw);
    }
  }
  flush();
  return { parts, units };
}

const escapeText = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u00A0/g, '&nbsp;');

type TagKind = { open: boolean; name: string };

/**
 * Whether a token is a lone open or close tag. Anything else (void tags, comments,
 * entities, a whole protected element) stands on its own and may move freely.
 */
function tagKind(raw: string): TagKind | undefined {
  const nodes = tokenize(raw);
  const node = nodes[0];
  if (nodes.length !== 1 || node?.kind !== 'tag' || VOID.has(node.name) || node.selfClosing) return undefined;
  return { open: !node.closing, name: node.name };
}

/**
 * Pairs each close tag with the nearest open tag of the same name before it, for
 * tokens taken in `order`. Opens that a close skips over (crossed nesting) stay unpaired.
 */
function pairTags(order: number[], kinds: (TagKind | undefined)[]): Map<number, number> {
  const pairs = new Map<number, number>();
  const stack: number[] = [];
  for (const n of order) {
    const kind = kinds[n];
    if (!kind) continue;
    if (kind.open) {
      stack.push(n);
      continue;
    }
    for (let i = stack.length - 1; i >= 0; i--) {
      if (kinds[stack[i]!]!.name === kind.name) {
        pairs.set(stack[i]!, n);
        stack.length = i;
        break;
      }
    }
  }
  return pairs;
}

/**
 * True when `translated` carries each of the unit's tokens exactly once and no
 * others, and its open and close tags still pair up the way they did in the
 * source. A translator may reorder tokens to fit the target language, but
 * `</a>` before `<a>`, or `<b><i></b></i>`, would rebuild into broken HTML.
 */
export function tokensIntact(unit: Unit, translated: string): boolean {
  const order: number[] = [];
  const seen = new Set<number>();
  for (const m of translated.matchAll(ANY_TOKEN)) {
    const n = Number(m[1]);
    if (n >= unit.tokens.length || seen.has(n)) return false;
    seen.add(n);
    order.push(n);
  }
  if (seen.size !== unit.tokens.length || /[\uE000\uE001]/.test(translated.replace(ANY_TOKEN, ''))) return false;

  const kinds = unit.tokens.map(tagKind);
  const expected = pairTags(
    unit.tokens.map((_, n) => n),
    kinds,
  );
  const actual = pairTags(order, kinds);
  return expected.size === actual.size && [...expected].every(([open, close]) => actual.get(open) === close);
}

/** Rebuilds the page. A unit without a translation keeps its original HTML. */
export function reconstruct(extracted: Extracted, translations: (string | undefined)[]): string {
  return extracted.parts
    .map((part) => {
      if (typeof part === 'string') return part;
      const unit = extracted.units[part]!;
      const translated = translations[part];
      if (translated === undefined || !tokensIntact(unit, translated)) return unit.raw;
      let out = '';
      let cursor = 0;
      for (const m of translated.matchAll(ANY_TOKEN)) {
        out += escapeText(translated.slice(cursor, m.index)) + unit.tokens[Number(m[1])]!;
        cursor = m.index + m[0].length;
      }
      return out + escapeText(translated.slice(cursor));
    })
    .join('');
}
