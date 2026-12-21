import { describe, it, expect } from 'vitest';
import { testContains, testNotContains, getFixturesDir } from './helpers.js';
import { join, dirname } from 'path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { mdxToMarkdown } from '../src/parse.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * This file serves as a template for testing new component plugins.
 * 
 * To add a test for a new component:
 * 1. Copy one of the describe blocks below
 * 2. Replace "ComponentName" with your component name
 * 3. Add test cases for your component's transformation
 * 4. Update the expected output based on how your plugin transforms the component
 * 
 * Example:
 * 
 * describe('Tabs Component', () => {
 *   it('should transform Tabs to expected markdown', async () => {
 *     const mdx = `<Tabs><Tab tabid="js">JS</Tab></Tabs>`;
 *     await testContains(mdx, 'expected markdown output');
 *   });
 * });
 */

describe('ESM Import Stripping', () => {
  it('should remove ESM imports', async () => {
    const mdx = `import { Component } from './component.mdx';

# Content`;

    await testNotContains(mdx, "import { Component }");
    await testContains(mdx, '# Content');
  });

  it('should remove multiple ESM imports', async () => {
    const mdx = `import { A } from './a.mdx';
import { B } from './b.mdx';

# Content`;

    await testNotContains(mdx, ['import { A }', "import { B }"]);
    await testContains(mdx, '# Content');
  });
});

describe('Strip custom MDX (after other plugins)', () => {
  it('should replace unhandled flow components with plain text', async () => {
    const mdx = `<Admonition title="Note">Inner content here.</Admonition>`;
    await testContains(mdx, 'Inner content here.');
    await testNotContains(mdx, '<Admonition');
  });

  it('should replace unhandled inline components with plain text', async () => {
    const mdx = `Before <Badge>beta</Badge> after`;
    await testContains(mdx, 'Before beta after');
    await testNotContains(mdx, '<Badge');
  });

  it('should not strip known components that other plugins handle', async () => {
    // Image is handled by transformImage before stripCustomMdx
    const mdx = `<Image src="/logo.png" alt="Logo" />`;
    await testContains(mdx, '![Logo](/logo.png)');
    await testNotContains(mdx, '<Image');
  });

  it('should preserve spaces and line breaks when unwrapping', async () => {
    const mdx = `<Wrap>
First paragraph.

Second paragraph with **bold**.
</Wrap>`;
    await testContains(mdx, 'First paragraph.');
    await testContains(mdx, 'Second paragraph with **bold**.');
    await testContains(mdx, 'First paragraph.\n\nSecond paragraph');
    await testNotContains(mdx, '<Wrap');
  });
});

describe('Headings (Section/Heading → markdown # levels)', () => {
  it('should convert root-level Heading to h1 (# )', async () => {
    const mdx = `<Heading>Document Title</Heading>`;
    await testContains(mdx, '# Document Title');
    await testNotContains(mdx, '<Heading>');
  });

  it('should convert Section > Heading to h1 (# )', async () => {
    const mdx = `<Section><Heading>Section Title</Heading>Body</Section>`;
    await testContains(mdx, '# Section Title');
    await testNotContains(mdx, '<Section>');
    await testNotContains(mdx, '<Heading>');
  });

  it('should convert nested Section > Section > Heading to h1 and h2', async () => {
    const mdx = `<Section>
  <Heading>Level 1</Heading>
  <Section>
    <Heading>Level 2</Heading>
    Content
  </Section>
</Section>`;
    await testContains(mdx, '# Level 1');
    await testContains(mdx, '## Level 2');
  });

  it('should use explicit depth attribute when present', async () => {
    const mdx = `<Heading depth={3}>Explicit H3</Heading>`;
    await testContains(mdx, '### Explicit H3');
  });
});

describe('Code Block Info Cleanup', () => {
  it('should strip props from fenced code block info strings', async () => {
    const mdx = `\`\`\`sh copyable={true} linenos={false}
echo hello
\`\`\``;
    // Language is kept, props are stripped
    await testContains(mdx, '```sh');
    await testNotContains(mdx, 'copyable');
    await testNotContains(mdx, 'linenos');
  });

  it('should leave plain language identifiers unchanged', async () => {
    const mdx = `\`\`\`python
print("hi")
\`\`\``;
    await testContains(mdx, '```python');
  });
});

describe('Tabs Component', () => {
  it('should render each Tab as an H3 heading followed by its content', async () => {
    const mdx = `<Tabs>
  <Tab tabid="cli" name="Atlas CLI">

    CLI content here.

  </Tab>
  <Tab tabid="ui" name="Atlas UI">

    UI content here.

  </Tab>
</Tabs>`;
    await testContains(mdx, ['### Atlas CLI', 'CLI content here', '### Atlas UI', 'UI content here']);
    await testNotContains(mdx, ['<Tabs', '<Tab', 'tabid']);
  });

  it('should preserve content order across multiple tabs', async () => {
    const mdx = `<Tabs>
  <Tab name="First">

    First tab content.

  </Tab>
  <Tab name="Second">

    Second tab content.

  </Tab>
  <Tab name="Third">

    Third tab content.

  </Tab>
</Tabs>`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(mdx);
    const firstIdx = result.indexOf('### First');
    const secondIdx = result.indexOf('### Second');
    const thirdIdx = result.indexOf('### Third');
    expect(firstIdx).toBeLessThan(secondIdx);
    expect(secondIdx).toBeLessThan(thirdIdx);
  });
});

describe('Tabs defaults mode', () => {
  const driversTabs = `<Tabs tabset="drivers">
  <Tab tabid="shell" name="MongoDB Shell">

Shell content here.

  </Tab>
  <Tab tabid="nodejs" name="Node.js">

Node content here.

  </Tab>
</Tabs>`;

  const anonTabs = `<Tabs>
  <Tab tabid="linux" name="Linux">

Linux content here.

  </Tab>
  <Tab tabid="windows" name="Windows">

Windows content here.

  </Tab>
</Tabs>`;

  it('keeps only the mapped default tab for a selector-driven tabset', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(driversTabs, undefined, undefined, {
      defaultTabsOnly: true,
      tabsetDefaults: { drivers: 'nodejs' },
    });
    expect(result).toContain('Node content here.');
    expect(result).not.toContain('Shell content here.');
  });

  it('keeps the first tab for an anonymous tabset with no mapped default', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(anonTabs, undefined, undefined, {
      defaultTabsOnly: true,
      tabsetDefaults: {},
    });
    expect(result).toContain('Linux content here.');
    expect(result).not.toContain('Windows content here.');
  });

  it('emits every tab when defaultTabsOnly is not set', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(driversTabs);
    expect(result).toContain('Shell content here.');
    expect(result).toContain('Node content here.');
  });
});

describe('Tab info comment', () => {
  const driversTabs = `<Tabs tabset="drivers">
  <Tab tabid="shell" name="MongoDB Shell">

Shell content.

  </Tab>
  <Tab tabid="nodejs" name="Node.js">

Node content.

  </Tab>
</Tabs>`;

  const noTabs = `# Just a heading\n\nSome prose.\n`;
  const preamble = 'Tab options. Use ?tabs=<id> or ?allTabs=true.';

  it('prepends an HTML comment listing available tabs grouped by tabset', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(driversTabs, undefined, undefined, {
      defaultTabsOnly: true,
      tabsetDefaults: { drivers: 'nodejs' },
      tabInfoComment: preamble,
    });
    expect(result.startsWith('<!--')).toBe(true);
    expect(result).toContain('Available tabs:');
    expect(result).toContain('drivers: shell, nodejs');
    expect(result).toContain(preamble);
    // Comment lists ALL tabs even though only the default survives in the body.
    expect(result).toContain('Node content.');
    expect(result).not.toContain('Shell content.');
  });

  it('emits no comment when tabInfoComment is not provided', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(driversTabs);
    expect(result.startsWith('<!--')).toBe(false);
  });

  it('emits no comment when the page has no tabs', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(noTabs, undefined, undefined, { tabInfoComment: preamble });
    expect(result).not.toContain('Available tabs:');
  });

  it('labels a tabset with no tabset attribute as "other tabs"', async () => {
    const anon = `<Tabs>
  <Tab tabid="deploy" name="Deploy">

Deploy content.

  </Tab>
  <Tab tabid="secure" name="Secure">

Secure content.

  </Tab>
</Tabs>`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(anon, undefined, undefined, { tabInfoComment: preamble });
    expect(result).toContain('other tabs: deploy, secure');
    expect(result).not.toContain('(unnamed)');
  });
});

describe('Tabs Component — tabMarkers', () => {
  const driversTabs = `<Tabs tabset="drivers">
  <Tab tabid="shell" name="MongoDB Shell">

Shell content here.

  </Tab>
  <Tab tabid="nodejs" name="Node.js">

Node content here.

  </Tab>
</Tabs>`;

  it('wraps each tab in start/end markers carrying tabid and tabset', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(driversTabs, undefined, undefined, { tabMarkers: true });
    // Literal shape asserted here because docs-site parses these markers with a
    // copied regex (see docs-site/src/utils/tab-markers.ts).
    expect(result).toContain('<!--tab tabid="shell" tabset="drivers"-->');
    expect(result).toContain('<!--tab tabid="nodejs" tabset="drivers"-->');
    expect(result).toContain('<!--/tab-->');
    expect(result.match(/<!--\/tab-->/g)).toHaveLength(2);
    // Markers surround the tab, they do not replace its rendered content.
    expect(result).toContain('### Node.js');
    expect(result).toContain('Node content here.');
  });

  it('omits the tabset attribute for an anonymous tabset', async () => {
    const anon = `<Tabs>
  <Tab tabid="linux" name="Linux">

Linux content here.

  </Tab>
</Tabs>`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(anon, undefined, undefined, { tabMarkers: true });
    expect(result).toContain('<!--tab tabid="linux"-->');
  });

  it('emits a marker with no tabid for a tab that has none', async () => {
    const noId = `<Tabs tabset="drivers">
  <Tab name="Unlabeled">

Unlabeled content.

  </Tab>
</Tabs>`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(noId, undefined, undefined, { tabMarkers: true });
    expect(result).toContain('<!--tab tabset="drivers"-->');
  });

  it('emits no markers when tabMarkers is not set (unchanged behavior)', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(driversTabs);
    expect(result).not.toContain('<!--tab');
    expect(result).not.toContain('<!--/tab-->');
  });
});

describe('Tabs Component — tabFilters', () => {
  const tabsMdx = `<Tabs>
  <Tab tabid="cli" name="Atlas CLI">

    CLI content here.

  </Tab>
  <Tab tabid="api" name="Atlas Administration API">

    API content here.

  </Tab>
  <Tab tabid="ui" name="Atlas UI">

    UI content here.

  </Tab>
</Tabs>`;

  it('keeps only the requested tab and drops the others', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(tabsMdx, undefined, undefined, { tabFilters: ['cli'] });
    expect(result).toContain('### Atlas CLI');
    expect(result).toContain('CLI content here');
    expect(result).not.toContain('### Atlas Administration API');
    expect(result).not.toContain('API content here');
    expect(result).not.toContain('### Atlas UI');
    expect(result).not.toContain('UI content here');
  });

  it('keeps multiple requested tabs and preserves document order', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    // Request in reverse order; output must still follow source order.
    const result = await mdxToMarkdown(tabsMdx, undefined, undefined, { tabFilters: ['ui', 'cli'] });
    expect(result).toContain('### Atlas CLI');
    expect(result).toContain('### Atlas UI');
    expect(result).not.toContain('### Atlas Administration API');
    expect(result.indexOf('### Atlas CLI')).toBeLessThan(result.indexOf('### Atlas UI'));
  });

  it('matches tabid case-insensitively and ignores surrounding whitespace', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(tabsMdx, undefined, undefined, { tabFilters: ['  CLI  '] });
    expect(result).toContain('### Atlas CLI');
    expect(result).not.toContain('### Atlas UI');
  });

  it('drops all tabs when no tabid matches, without erroring, leaving surrounding content', async () => {
    const wrapped = `Intro paragraph.\n\n${tabsMdx}\n\nOutro paragraph.`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(wrapped, undefined, undefined, { tabFilters: ['does-not-exist'] });
    expect(result).not.toContain('### Atlas CLI');
    expect(result).not.toContain('### Atlas Administration API');
    expect(result).not.toContain('### Atlas UI');
    // Non-tab content is untouched.
    expect(result).toContain('Intro paragraph.');
    expect(result).toContain('Outro paragraph.');
  });

  it('emits every tab when tabFilters is omitted (unchanged behavior)', async () => {
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(tabsMdx);
    expect(result).toContain('### Atlas CLI');
    expect(result).toContain('### Atlas Administration API');
    expect(result).toContain('### Atlas UI');
  });
});

describe('Procedure / Step Components', () => {
  it('should convert <Procedure>/<Step> with <StepHeading> to an ordered list', async () => {
    const mdx = `<Procedure style="normal">
  <Step>
    <StepHeading>

      First step title.

    </StepHeading>
  </Step>

  <Step>
    <StepHeading>

      Second step title.

    </StepHeading>
  </Step>
</Procedure>`;

    await testContains(mdx, ['1.', 'First step title', '2.', 'Second step title']);
    await testNotContains(mdx, ['<Procedure', '<Step', '<StepHeading']);
  });

  it('should convert <Procedure>/<Step> with markdown headings to an ordered list', async () => {
    const mdx = `<Procedure style="normal">
  <Step>

    #### View all of your organizations.

    - Sub-item A.
    - Sub-item B.

  </Step>

  <Step>

    #### Click Next.

  </Step>
</Procedure>`;

    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(mdx);

    expect(result).toContain('1.');
    expect(result).toContain('View all of your organizations');
    expect(result).toContain('Sub-item A');
    expect(result).toContain('2.');
    expect(result).toContain('Click Next');
    expect(result).not.toContain('<Procedure');
    expect(result).not.toContain('<Step');
  });

  it('should nest sub-content (bullets, paragraphs) inside the numbered step', async () => {
    const mdx = `<Procedure style="normal">
  <Step>
    <StepHeading>

      Configure the settings.

    </StepHeading>

    - Enable option A.
    - Enable option B.

    See the documentation for details.

  </Step>
</Procedure>`;

    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(mdx);

    // Step title as item 1
    expect(result).toContain('1.');
    expect(result).toContain('Configure the settings');
    // Sub-bullets and body paragraph present
    expect(result).toContain('Enable option A');
    expect(result).toContain('Enable option B');
    expect(result).toContain('See the documentation for details');
    // No raw MDX tags
    expect(result).not.toContain('<Step');
  });
});

describe('Table Component', () => {
  it('should convert a simple table to a GFM markdown table', async () => {
    const mdx = `<Table>
  <TableHead>
    <TableRow>
      <TableHeaderCell>Role (UI)</TableHeaderCell>
      <TableHeaderCell>Role (API)</TableHeaderCell>
    </TableRow>
  </TableHead>
  <TableBody>
    <TableRow>
      <TableCell>Owner</TableCell>
      <TableCell>ORG_OWNER</TableCell>
    </TableRow>
  </TableBody>
</Table>`;
    await testContains(mdx, ['| Role (UI) |', '| --- |', '| Owner |']);
    await testNotContains(mdx, ['<Table', '<TableRow', '<TableCell', '<TableHead']);
  });

  it('should preserve inline code in cells', async () => {
    const mdx = `<Table>
  <TableHead>
    <TableRow>
      <TableHeaderCell>Name</TableHeaderCell>
    </TableRow>
  </TableHead>
  <TableBody>
    <TableRow>
      <TableCell>\`ORG_OWNER\`</TableCell>
    </TableRow>
  </TableBody>
</Table>`;
    await testContains(mdx, '`ORG_OWNER`');
    await testNotContains(mdx, '<TableCell');
  });

  it('should preserve links in cells', async () => {
    const mdx = `<Table>
  <TableHead>
    <TableRow>
      <TableHeaderCell>Resource</TableHeaderCell>
    </TableRow>
  </TableHead>
  <TableBody>
    <TableRow>
      <TableCell>[Atlas Docs](/docs/atlas)</TableCell>
    </TableRow>
  </TableBody>
</Table>`;
    await testContains(mdx, '[Atlas Docs](/docs/atlas)');
    await testNotContains(mdx, '<TableCell');
  });

  it('should flatten list content in cells with semicolon separators', async () => {
    const mdx = `<Table>
<TableHead>
<TableRow>
<TableHeaderCell>Description</TableHeaderCell>
</TableRow>
</TableHead>
<TableBody>
<TableRow>
<TableCell>

- Create projects.
- Delete projects.
- View projects.

</TableCell>
</TableRow>
</TableBody>
</Table>`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(mdx);
    expect(result).toContain('Create projects.');
    expect(result).toContain('Delete projects.');
    expect(result).toContain('View projects.');
    expect(result).toContain('; ');
    expect(result).not.toContain('<TableCell');
  });

  it('should handle empty cells', async () => {
    const mdx = `<Table>
<TableHead>
<TableRow>
<TableHeaderCell>UI</TableHeaderCell>
<TableHeaderCell>API</TableHeaderCell>
</TableRow>
</TableHead>
<TableBody>
<TableRow>
<TableCell></TableCell>
<TableCell>ORG\_OWNER</TableCell>
</TableRow>
</TableBody>
</Table>`;
    const { mdxToMarkdown } = await import('../src/parse.js');
    const result = await mdxToMarkdown(mdx);
    expect(result).toContain('| UI | API |');
    expect(result).toContain('ORG');
    expect(result).not.toContain('<TableCell');
  });
});

describe('Substitution References from _references.ts', () => {
  // Fixture project has _references.ts with "service": "Atlas", "product": "MongoDB"
  const contentMdxDir = join(getFixturesDir(), '..');
  const sourceFilePath = 'fixtures/project/page.mdx';

  it('should replace <Reference type="substitution" refKey="..."> with the value from _references.ts', async () => {
    const mdx = `Use <Reference refKey="service" type="substitution" /> to manage data.`;
    await testContains(mdx, 'Use Atlas to manage data.', { contentMdxDir, sourceFilePath });
  });

  it('should handle multiple substitution references in one file', async () => {
    const mdx = `<Reference refKey="service" type="substitution" /> and <Reference refKey="product" type="substitution" />.`;
    await testContains(mdx, ['Atlas', 'MongoDB'], { contentMdxDir, sourceFilePath });
  });

  it('should remove unresolved substitution references gracefully', async () => {
    const mdx = `Before <Reference refKey="unknown-key" type="substitution" /> after.`;
    // Unresolved refs are stripped; surrounding text remains
    await testContains(mdx, 'Before', { contentMdxDir, sourceFilePath });
    await testNotContains(mdx, '<Reference', { contentMdxDir, sourceFilePath });
  });
});


describe('Admonition labels', () => {
  const siteStrings = (locale: string) =>
    JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../../../docs-site/src/internationalization',
          `platform-strings.${locale}.json`
        ),
        'utf-8'
      )
    ) as Record<string, string>;

  it('uses the site ja-jp labels when provided', async () => {
    const ja = siteStrings('ja-jp');
    const labels = {
      note: ja['admonition.note'],
      warning: ja['admonition.warning'],
    };
    const out = await mdxToMarkdown(
      '<Note>Body</Note>\n\n<Warning title="Backups">Body</Warning>',
      undefined,
      undefined,
      { admonitionLabels: labels }
    );
    expect(out).toContain(`**${ja['admonition.note']}:**`);
    expect(out).toContain(`**${ja['admonition.warning']}: Backups**`);
    expect(out).not.toContain('Note:');
  });

  it('keeps English labels without a locale and for See also', async () => {
    const out = await mdxToMarkdown('<Tip>A</Tip>\n\n<Seealso>B</Seealso>', undefined, undefined, {
      admonitionLabels: { note: '注記' },
    });
    expect(out).toContain('**Tip:**');
    expect(out).toContain('**See also:**');
  });
});
