import { describe, expect, it } from 'vitest';
import { extract } from '../src/extract.js';
import { reconstruct } from '../src/reconstruct.js';

describe('flow-level JSX primary text props (bug 1)', () => {
  it('extracts title from a flow-level <Reference> inside a list item', () => {
    const content = extract(`Before

* <Reference name="tutorial/query-arrays" title="Query an Array" />

After
`);
    expect(content.payload['list[0].item[0].reference[0].@title']).toBe('Query an Array');
  });

  it('extracts title from a flow-level <Reference> without a name', () => {
    const content = extract('See:\n\n<Reference title="Read Documents" />\n');
    expect(content.payload['reference[0].@title']).toBe('Read Documents');
  });

  it('round-trips a translated flow-level title and keeps name byte-identical', () => {
    const source = '* <Reference name="tutorial/query-arrays" title="Query an Array" />\n';
    const content = extract(source);
    const translated = { ...content.payload, 'list[0].item[0].reference[0].@title': '[T]Query an Array[/T]' };
    const mdx = reconstruct(translated, content);
    expect(mdx).toContain('<Reference name="tutorial/query-arrays" title="[T]Query an Array[/T]"');
    expect(mdx).not.toContain('title="Query an Array"');
  });
});

describe('substitution <Reference value> (bug 2)', () => {
  it('inlines the value of a substitution Reference in a heading as an attr-wrap', () => {
    const content = extract(
      '### <Reference refKey="sbe-title" type="substitution" value="Slot-Based Query Execution Engine" />\n',
    );
    const heading = content.payload['heading[0]'];
    // The heading string must carry the value text between tokens, not be a bare token.
    expect(heading).toMatch(/Slot-Based Query Execution Engine/);
    expect(heading).not.toBe('S0');
    // refKey and type never enter the payload
    for (const [k, v] of Object.entries(content.payload)) {
      expect(v).not.toBe('sbe-title');
      expect(k).not.toMatch(/@(refKey|type)$/);
    }
  });

  it('inlines the value of a substitution Reference in a paragraph', () => {
    const content = extract(
      'The <Reference refKey="sbe-title" type="substitution" value="Slot-Based Query Execution Engine" /> moves work.',
    );
    expect(content.payload['paragraph[0]']).toMatch(/Slot-Based Query Execution Engine/);
  });

  it('round-trips a translated substitution value and keeps refKey/type byte-identical', () => {
    const source =
      '### <Reference refKey="sbe-title" type="substitution" value="Slot-Based Query Execution Engine" />\n';
    const content = extract(source);
    const headingKey = 'heading[0]';
    const original = content.payload[headingKey];
    const open = original.slice(0, original.indexOf('Slot'));
    const close = original.slice(original.indexOf('Engine') + 'Engine'.length);
    const translated = {
      ...content.payload,
      [headingKey]: `${open}[T]Slot-Based Query Execution Engine[/T]${close}`,
    };
    const mdx = reconstruct(translated, content);
    expect(mdx).toContain('<Reference refKey="sbe-title" type="substitution" value="[T]Slot-Based Query Execution Engine[/T]"');
    expect(mdx).not.toContain('value="Slot-Based Query Execution Engine"');
    expect(mdx).toContain('refKey="sbe-title"');
    expect(mdx).toContain('type="substitution"');
  });

  it('does not treat value on a non-substitution Reference as primary text', () => {
    const content = extract('<Reference name="a" type="replacement" value="keep me opaque" /> text\n');
    // kind 'reference' with no primaryTextProp: value stays an opaque token, not extracted
    for (const v of Object.values(content.payload)) {
      expect(v).not.toBe('keep me opaque');
    }
  });

  it.each(['7.0', 'v8.0', '8.0.x', '©', '→'])('leaves a non-prose value (%s) untranslated', (value) => {
    const content = extract(`### <Reference refKey="k" type="substitution" value="${value}" />\n`);
    for (const v of Object.values(content.payload)) expect(v).not.toContain(value);
  });
});

describe('<Wayfinding description>', () => {
  const source = `<Wayfinding title="MongoDB with drivers" description="See the driver page:">
  <WayfindingOption id="nodejs" title="Node.js" href="https://example.com/node" />
</Wayfinding>
`;

  it('extracts the description and writes the translation back', () => {
    const content = extract(source);
    expect(content.payload['wayfinding[0].@description']).toBe('See the driver page:');

    const mdx = reconstruct(
      { ...content.payload, 'wayfinding[0].@description': 'Consulte la página "del driver":' },
      content,
    );
    expect(extract(mdx).payload['wayfinding[0].@description']).toBe('Consulte la página "del driver":');
    expect(mdx).toContain('href="https://example.com/node"');
  });

  it('leaves description on other components untranslated', () => {
    const content = extract('<Card description="Keep me">\n</Card>\n');
    expect(Object.values(content.payload)).not.toContain('Keep me');
  });
});
