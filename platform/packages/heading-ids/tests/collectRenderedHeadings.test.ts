import { collectRenderedHeadings, normalizeHeadingText, renderedText } from '../src';
import type { MdastLikeNode } from '../src';

const jsx = (name: string, attrs: { name: string; value: unknown }[], children: MdastLikeNode[] = []): MdastLikeNode =>
  ({ type: 'mdxJsxFlowElement', name, attributes: attrs, children });

const level = (value: string) => ({
  name: 'headingLevel',
  value: { type: 'mdxJsxAttributeValueExpression', value },
});

describe('collectRenderedHeadings', () => {
  it('collects StepHeading and Collapsible titles, which are not heading nodes in the mdast', () => {
    const headings = collectRenderedHeadings([
      { type: 'heading', depth: 2, children: [{ type: 'text', value: 'Overview' }] },
      jsx('StepHeading', [level('3')], [{ type: 'paragraph', children: [{ type: 'text', value: 'Create the index.' }] }]),
      jsx('Collapsible', [{ name: 'heading', value: 'Which fields contain search terms?' }, level('3')]),
    ]);

    expect(headings).toEqual([
      { depth: 2, text: 'Overview', matchText: 'Overview' },
      { depth: 3, text: 'Create the index.', matchText: 'Create the index.' },
      { depth: 3, text: 'Which fields contain search terms?', matchText: 'Which fields contain search terms?' },
    ]);
  });

  it('keeps document order for headings nested in a collapsible body', () => {
    const headings = collectRenderedHeadings([
      jsx('Collapsible', [{ name: 'heading', value: 'Outer' }, level('2')], [
        { type: 'heading', depth: 3, children: [{ type: 'text', value: 'Inner' }] },
      ]),
      { type: 'heading', depth: 2, children: [{ type: 'text', value: 'After' }] },
    ]);

    expect(headings.map((h) => h.text)).toEqual(['Outer', 'Inner', 'After']);
  });

  it('drops role text from matchText but keeps it in text', () => {
    const [heading] = collectRenderedHeadings([
      {
        type: 'heading',
        depth: 2,
        children: [
          { type: 'text', value: 'Run a ' },
          { type: 'mdxJsxTextElement', name: 'RefRole', children: [{ type: 'text', value: 'query' }] },
        ],
      },
    ]);

    expect(heading).toEqual({ depth: 2, text: 'Run a query', matchText: 'Run a ' });
  });

  it('defaults a missing depth to 1 and a missing headingLevel to 3', () => {
    const headings = collectRenderedHeadings([
      { type: 'heading', children: [{ type: 'text', value: 'Title' }] },
      jsx('StepHeading', [], [{ type: 'text', value: 'Step' }]),
    ]);

    expect(headings.map((h) => h.depth)).toEqual([1, 3]);
  });

  it('skips a Collapsible with no heading attribute', () => {
    expect(collectRenderedHeadings([jsx('Collapsible', [])])).toEqual([]);
  });
});

describe('renderedText', () => {
  it('uses the baked value of a substitution reference', () => {
    const node = jsx('Reference', [
      { name: 'type', value: 'substitution' },
      { name: 'value', value: 'MongoDB Atlas' },
    ]);

    expect(renderedText({ type: 'heading', children: [{ type: 'text', value: 'Use ' }, node] })).toBe(
      'Use MongoDB Atlas',
    );
  });
});

describe('normalizeHeadingText', () => {
  it('collapses whitespace and trims', () => {
    expect(normalizeHeadingText('  Next \n  Steps ')).toBe('Next Steps');
  });
});
