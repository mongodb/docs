import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEGACY_TOC_DIR, listLegacyBundles, planLegacyBundles } from '../src/legacy-bundles.js';
import { contentEntry, docset, makeContentData, version } from './fixtures.js';

const eol = (versionName: string) => version(versionName, false, 'link');

const docsetsByProject = {
  'kafka-connector': docset('kafka-connector', [version('current'), eol('v1.13'), eol('v1.14')]),
  realm: docset('realm', [eol('main')]),
  docs: docset('docs', [version('current'), version('v4.0', false, 'download')]),
};

const contentData = () =>
  makeContentData({
    docsetsByProject,
    docsPaths: {
      'kafka-connector/current': contentEntry('kafka-connector', 'current'),
      'kafka-connector/v1.13': contentEntry('kafka-connector', 'v1.13', false),
      'kafka-connector/v1.14': contentEntry('kafka-connector', 'v1.14', false),
      realm: contentEntry('realm', '', false),
      'docs/current': contentEntry('docs', 'current'),
    },
  });

const allStems = new Set(['kafka-connector-v1.13', 'kafka-connector-v1.14', 'realm-main']);

describe('listLegacyBundles', () => {
  it('lists only eol: link versions, sorted by stem', () => {
    expect(listLegacyBundles(docsetsByProject).map((b) => b.stem)).toEqual([
      'kafka-connector-v1.13',
      'kafka-connector-v1.14',
      'realm-main',
    ]);
  });
});

describe('planLegacyBundles', () => {
  let root: string;
  let legacyTocDir: string;

  const plan = (only?: string[], allContentData = contentData()) =>
    planLegacyBundles({ docsetsByProject, allContentData, legacyTocDir, only });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-bundles-'));
    legacyTocDir = path.join(root, LEGACY_TOC_DIR);
    fs.mkdirSync(legacyTocDir, { recursive: true });
    for (const stem of allStems) fs.writeFileSync(path.join(legacyTocDir, `${stem}.ts`), '');
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('plans every bundle with its own content path', () => {
    expect(plan()).toEqual([
      { tocFile: 'kafka-connector-v1.13', version: 'v1.13', contentPaths: ['kafka-connector/v1.13'] },
      { tocFile: 'kafka-connector-v1.14', version: 'v1.14', contentPaths: ['kafka-connector/v1.14'] },
      { tocFile: 'realm-main', version: 'main', contentPaths: ['realm'] },
    ]);
  });

  it('limits the plan to the named bundles', () => {
    expect(plan(['realm-main', 'kafka-connector-v1.14']).map((job) => job.tocFile)).toEqual([
      'kafka-connector-v1.14',
      'realm-main',
    ]);
  });

  it('rejects an unknown bundle name and lists the valid ones', () => {
    expect(() => plan(['kafka-connector-v9'])).toThrow(
      /Unknown legacy bundle: kafka-connector-v9\. Valid bundles: kafka-connector-v1\.13, kafka-connector-v1\.14, realm-main/,
    );
  });

  it('fails when a planned bundle has no legacy TOC file', () => {
    fs.rmSync(path.join(legacyTocDir, 'realm-main.ts'));
    expect(() => plan()).toThrow(/realm-main: no legacy TOC file/);
  });

  it('ignores a missing TOC file for a bundle that is not named', () => {
    fs.rmSync(path.join(legacyTocDir, 'realm-main.ts'));
    expect(plan(['kafka-connector-v1.13']).map((job) => job.tocFile)).toEqual(['kafka-connector-v1.13']);
  });

  it('fails when a planned bundle has no content directory', () => {
    const data = contentData();
    delete data.docsPaths.realm;
    expect(() => plan(undefined, data)).toThrow(/realm-main: no content directory/);
  });
});
