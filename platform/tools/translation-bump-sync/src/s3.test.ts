import { PutObjectCommand } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import { openObjects, S3Objects, type S3Like } from './s3.js';
import { DirObjects, PageStore, StoredMemory } from './store.js';

/** In-memory bucket that records what was put. */
const fakeBucket = () => {
  const objects = new Map<string, { body: string; contentType?: string }>();
  const client: S3Like = {
    async send(command) {
      const { Bucket, Key } = command.input;
      const id = `${Bucket}/${Key}`;
      if (command instanceof PutObjectCommand) {
        objects.set(id, { body: String(command.input.Body), contentType: command.input.ContentType });
        return {};
      }
      const found = objects.get(id);
      if (!found) throw Object.assign(new Error('missing'), { name: 'NoSuchKey' });
      return { Body: { transformToString: async () => found.body } };
    },
  };
  return { client, objects };
};

describe('S3Objects', () => {
  it('reads and writes under the prefix, with a content type', async () => {
    const { client, objects } = fakeBucket();
    const s3 = new S3Objects('bucket', 'bump', client);
    expect(await s3.get('es/a.page.html')).toBeUndefined();
    await s3.put('es/a.page.html', '<p>hola</p>', 'text/html; charset=utf-8');
    expect(objects.get('bucket/bump/es/a.page.html')).toEqual({
      body: '<p>hola</p>',
      contentType: 'text/html; charset=utf-8',
    });
    expect(await s3.get('es/a.page.html')).toBe('<p>hola</p>');
    expect(s3.describe()).toBe('s3://bucket/bump/');
  });

  it('treats NotFound and a bare 404 as a missing object', async () => {
    const failing = (error: Error): S3Like => ({
      send: async () => {
        throw error;
      },
    });
    const notFound = Object.assign(new Error('nf'), { name: 'NotFound' });
    const status404 = Object.assign(new Error('nf'), { name: 'UnknownError', $metadata: { httpStatusCode: 404 } });
    expect(await new S3Objects('bucket', '', failing(notFound)).get('x')).toBeUndefined();
    expect(await new S3Objects('bucket', '', failing(status404)).get('x')).toBeUndefined();
    // AccessDenied (403) is what S3 sends for a missing key without s3:ListBucket: still an error.
    const forbidden = Object.assign(new Error('no'), { name: 'AccessDenied', $metadata: { httpStatusCode: 403 } });
    await expect(new S3Objects('bucket', '', failing(forbidden)).get('x')).rejects.toThrow('no');
  });

  it('fails on anything but a missing object, so an unreadable bucket is never taken for an empty one', async () => {
    const denied: S3Like = {
      send: async () => {
        throw Object.assign(new Error('no'), { name: 'AccessDenied' });
      },
    };
    await expect(new S3Objects('bucket', '', denied).get('manifest.json')).rejects.toThrow('no');
    await expect(PageStore.open(new S3Objects('bucket', '', denied), 'es')).rejects.toThrow('no');
  });

  it('backs the page store and the translation memory', async () => {
    const { client, objects } = fakeBucket();
    const s3 = new S3Objects('bucket', '', client);
    const key = { locale: 'es', pathname: '/docs/api/doc/x', partial: true };
    const store = await PageStore.open(s3, 'es');
    await store.put(key, '<p>hola</p>', 'h1');
    await store.save();
    const memory = await StoredMemory.open(s3, 'es');
    memory.set('k', 'valor');
    await memory.save();

    expect([...objects.keys()].sort()).toEqual([
      'bucket/es/docs/api/doc/x.partial.html',
      'bucket/manifest/es.json',
      'bucket/memory/es.json',
    ]);
    expect((await PageStore.open(s3, 'es')).isCurrent(key, 'h1')).toBe(true);
    expect((await StoredMemory.open(s3, 'es')).get('k')).toBe('valor');
  });
});

describe('openObjects', () => {
  it('opens a bucket for s3:// and a directory otherwise', () => {
    expect(openObjects('s3://my-bucket/bump/prod').describe()).toBe('s3://my-bucket/bump/prod/');
    expect(openObjects('s3://my-bucket').describe()).toBe('s3://my-bucket/');
    expect(openObjects('./out')).toBeInstanceOf(DirObjects);
  });
});
