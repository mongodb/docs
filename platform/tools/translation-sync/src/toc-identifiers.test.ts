import { describe, expect, it } from 'vitest';
import { identifierTerms, isIdentifierLabel } from './toc-identifiers.js';

describe('isIdentifierLabel', () => {
  it.each([
    '$replaceWith',
    '$[]',
    '$minN-array-element',
    'db.killOp',
    'rs.reconfig',
    'db.collection.estimatedDocumentCount',
    'PlanCache.help',
    'listIndexes()',
    'getInsertedCount()',
    'moveChunk',
    'replSetFreeze',
    'agent_engine_sdk.app',
    'find',
    'mongodump',
    'agent-engine-sdk',
    'atlas api',
    '--dry-run',
    '`kubectl`',
  ])('treats %s as an identifier', (label) => {
    expect(isIdentifierLabel(label)).toBe(true);
  });

  it.each([
    'Get Started',
    'Quick Start',
    'Reduce $lookup Operations',
    'require() versus load()',
    'Java + Spring Data',
    'Install BI Connector on macOS',
    'Overview',
    '',
  ])('translates %s', (label) => {
    expect(isIdentifierLabel(label)).toBe(false);
  });
});

describe('identifierTerms', () => {
  it('finds identifiers inside longer labels', () => {
    expect(identifierTerms('Reduce $lookup Operations')).toEqual(['$lookup']);
    expect(identifierTerms('require() versus load()')).toEqual(['require()', 'load()']);
    expect(identifierTerms('Metadata: $searchMeta')).toEqual(['$searchMeta']);
    expect(identifierTerms('Operator `kubectl` & `oc`')).toEqual(['`kubectl`', '`oc`']);
  });

  it('strips surrounding punctuation before matching', () => {
    expect(identifierTerms('Use Disk Image Verification (macOS)')).toEqual(['macOS']);
    expect(identifierTerms('Set Up $iceberg, Then Query')).toEqual(['$iceberg']);
  });

  it('returns nothing for plain prose', () => {
    expect(identifierTerms('Get Started with Atlas')).toEqual([]);
  });

  it('translates words with a parenthetical attached, as Smartling does', () => {
    expect(identifierTerms('Return Ranked Namespaces(Cluster)')).toEqual([]);
  });
});
