import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DirObjects, PageStore, StoredMemory, objectName } from './store.js';

const tmp = () => mkdtempSync(join(tmpdir(), 'bump-sync-'));

describe('store', () => {
  it('names the page and the fragment of one URL differently', () => {
    const key = { locale: 'es', pathname: '/docs/api/doc/x/operation/op-a' };
    expect(objectName({ ...key, partial: false })).toBe('es/docs/api/doc/x/operation/op-a.page.html');
    expect(objectName({ ...key, partial: true })).toBe('es/docs/api/doc/x/operation/op-a.partial.html');
    expect(() => objectName({ locale: 'es', pathname: '/docs/../etc', partial: false })).toThrow();
  });

  it('writes a page under its object name and remembers what it was built from', async () => {
    const root = tmp();
    const key = { locale: 'es', pathname: '/docs/api/doc/x', partial: false };
    const store = await PageStore.open(new DirObjects(root), 'es');
    expect(store.isCurrent(key, 'h1')).toBe(false);
    await store.put(key, '<p>hola</p>', 'h1');
    await store.save();
    expect(readFileSync(join(root, 'es/docs/api/doc/x.page.html'), 'utf8')).toBe('<p>hola</p>');

    const reopened = await PageStore.open(new DirObjects(root), 'es');
    expect(reopened.isCurrent(key, 'h1')).toBe(true);
    expect(reopened.isCurrent(key, 'h2')).toBe(false);
    expect(reopened.isCurrent({ ...key, partial: true }, 'h1')).toBe(false);
  });

  it('does not record a page until save is called', async () => {
    const root = tmp();
    const key = { locale: 'es', pathname: '/docs/api/doc/x', partial: false };
    await (await PageStore.open(new DirObjects(root), 'es')).put(key, 'x', 'h1');
    expect((await PageStore.open(new DirObjects(root), 'es')).isCurrent(key, 'h1')).toBe(false);
  });

  it('keeps a translation memory per locale across runs', async () => {
    const objects = new DirObjects(tmp());
    const memory = await StoredMemory.open(objects, 'es');
    memory.set('k', 'valor');
    await memory.save();
    expect((await StoredMemory.open(objects, 'es')).get('k')).toBe('valor');
    expect((await StoredMemory.open(objects, 'pt-br')).get('k')).toBeUndefined();
  });

  it('keeps a manifest per locale, so overlapping syncs do not drop each other', async () => {
    const objects = new DirObjects(tmp());
    const es = await PageStore.open(objects, 'es');
    const pt = await PageStore.open(objects, 'pt-br'); // opened before es saves
    const key = { pathname: '/docs/api/doc/x', partial: false };
    await es.put({ ...key, locale: 'es' }, 'hola', 'h1');
    await pt.put({ ...key, locale: 'pt-br' }, 'olá', 'h1');
    await es.save();
    await pt.save();
    expect((await PageStore.open(objects, 'es')).isCurrent({ ...key, locale: 'es' }, 'h1')).toBe(true);
    expect((await PageStore.open(objects, 'pt-br')).isCurrent({ ...key, locale: 'pt-br' }, 'h1')).toBe(true);
  });
});
