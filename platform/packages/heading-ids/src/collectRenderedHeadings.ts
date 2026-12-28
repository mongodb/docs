/** The subset of an mdast node, including MDX JSX elements, that heading enumeration reads. */
export interface MdastLikeNode {
  type: string;
  name?: string;
  value?: string;
  depth?: number;
  attributes?: { name?: string; value?: unknown }[];
  children?: MdastLikeNode[];
}

export interface RenderedHeading {
  depth: number;
  text: string;
  /** Text used to match against Snooty's heading titles. */
  matchText: string;
}

const attributeValue = (node: MdastLikeNode, attrName: string): string | undefined => {
  const found = node.attributes?.find((a) => a.name === attrName);
  if (typeof found?.value === 'string') return found.value;
  // Numeric attributes are stored as expressions: `headingLevel={3}` -> { value: { value: '3' } }
  const expression = found?.value as { value?: unknown } | undefined;
  return typeof expression?.value === 'string' ? expression.value : undefined;
};

export const renderedText = (node: MdastLikeNode): string => {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value ?? '';
  if (node.name === 'Reference' && attributeValue(node, 'type') === 'substitution') {
    return attributeValue(node, 'value') ?? '';
  }
  return (node.children ?? []).map(renderedText).join('');
};

/**
 * Text used to line a rendered heading up with Snooty's title for it. Snooty records roles such as
 * `:pipeline:` with empty children, so the title reads "Can I run a query" where the page renders
 * "Can I run a `$search` query". Dropping role text from both sides lets them match; the id itself
 * still comes from the full rendered text, so the anchor keeps the resolved wording.
 */
const renderedMatchText = (node: MdastLikeNode): string => {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value ?? '';
  if (node.name === 'RefRole') return '';
  return (node.children ?? []).map(renderedMatchText).join('');
};

/**
 * Components that render an `h1`-`h6` through `Heading` but are not `heading` nodes in the mdast:
 * a step title lives in `StepHeading`'s children, and a collapsible's title is a `heading`
 * attribute (its children are body content). `Heading.tsx` slugs both at render time.
 */
const HEADING_COMPONENTS = new Set(['StepHeading', 'Heading', 'Collapsible']);

export const normalizeHeadingText = (text: string): string => text.replace(/\s+/g, ' ').trim();

/**
 * Collects every heading `Heading.tsx` will slug, in document order, at every depth. A single
 * slugger runs over them at render time, so ids are only stable if the same sequence is used here.
 */
export const collectRenderedHeadings = (nodes: MdastLikeNode[]): RenderedHeading[] => {
  const headings: RenderedHeading[] = [];
  const walk = (node: MdastLikeNode) => {
    if (node.type === 'heading') {
      headings.push({ depth: node.depth ?? 1, text: renderedText(node), matchText: renderedMatchText(node) });
      return;
    }
    if (node.type.startsWith('mdxJsx') && HEADING_COMPONENTS.has(String(node.name))) {
      const text =
        node.name === 'Collapsible'
          ? attributeValue(node, 'heading') ?? ''
          : renderedText({ type: 'root', children: node.children ?? [] });
      if (text) {
        headings.push({
          depth: Number(attributeValue(node, 'headingLevel')) || 3,
          text,
          matchText: text,
        });
      }
      // A collapsible's children are body content that can contain further headings.
      if (node.name === 'Collapsible') (node.children ?? []).forEach(walk);
      return;
    }
    (node.children ?? []).forEach(walk);
  };
  nodes.forEach(walk);
  return headings;
};
