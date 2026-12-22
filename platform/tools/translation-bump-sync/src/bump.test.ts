import { extract } from 'translation-html-adapter';
import { describe, expect, it } from 'vitest';
import { BUMP_EXTRACT_OPTIONS } from './bump.js';

describe('BUMP_EXTRACT_OPTIONS', () => {
  it("keeps Bump's API identifiers and the shared nav out of translation", () => {
    const { units } = extract(
      '<span class="operation-verb get">GET</span><span class="operation-path">/api/atlas/v2/groups list</span>' +
        '<div class="property-name">groupId name</div><span class="content-type">application/json type</span>' +
        '<span class="tag">Programmatic keys</span>' +
        '<div id="embed-top-body"><p>Nav text</p></div><div id="embed-bottom-body"><p>Footer text</p></div>' +
        '<p>Returns all projects.</p>',
      BUMP_EXTRACT_OPTIONS,
    );
    expect(units.map((u) => u.text)).toEqual(['Returns all projects.']);
  });
});
