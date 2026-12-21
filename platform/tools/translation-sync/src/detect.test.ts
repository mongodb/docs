import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyManifest, sha256File } from './manifest.js';
import { isTranslatable, planSync } from './detect.js';

function fixture(): { sourceRoot: string; targetRoot: string } {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'detect-'));
  const sourceRoot = path.join(base, 'source');
  const targetRoot = path.join(base, 'target');
  const write = (root: string, rel: string, body: string) => {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, body);
  };
  write(sourceRoot, 'content-mdx/voyageai/index.mdx', '# Hello');
  write(sourceRoot, 'content-mdx/voyageai/_references.json', '{"substitutions":{},"refs":{}}');
  write(sourceRoot, 'content-mdx/voyageai/_site.json', '{}');
  write(sourceRoot, 'content-mdx/voyageai/images/a.png', 'PNG');
  write(sourceRoot, 'content-mdx/other/index.mdx', '# Other');
  write(targetRoot, 'content-mdx/voyageai/index.mdx', '# Hola');
  write(targetRoot, 'content-mdx/voyageai/gone.mdx', '# Gone');
  return { sourceRoot, targetRoot };
}

describe('isTranslatable', () => {
  it('treats mdx and _references.json as translatable', () => {
    expect(isTranslatable('content-mdx/voyageai/index.mdx')).toBe(true);
    expect(isTranslatable('content-mdx/voyageai/_includes/x.mdx')).toBe(true);
    expect(isTranslatable('content-mdx/voyageai/_references.json')).toBe(true);
    expect(isTranslatable('content-mdx/voyageai/_site.json')).toBe(false);
    expect(isTranslatable('content-mdx/voyageai/images/a.png')).toBe(false);
  });
});

describe('planSync', () => {
  it('translates new/changed text, copies assets, removes orphans, limits to scope', () => {
    const { sourceRoot, targetRoot } = fixture();
    const plan = planSync({
      sourceRoot,
      targetRoot,
      manifest: emptyManifest('es', 'src', null),
      scopes: ['voyageai'],
      mode: 'incremental',
    });
    expect(plan.translate.sort()).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(plan.copy).toEqual([
      'content-mdx/voyageai/_site.json',
      'content-mdx/voyageai/images/a.png',
    ]);
    expect(plan.remove).toEqual(['content-mdx/voyageai/gone.mdx']);
    expect(plan.unchanged).toEqual([]);
  });

  it('skips unchanged text in incremental mode and re-plans all in full mode', () => {
    const { sourceRoot, targetRoot } = fixture();
    const manifest = emptyManifest('es', 'src', null);
    manifest.files['content-mdx/voyageai/index.mdx'] = {
      sourceSha256: sha256File(path.join(sourceRoot, 'content-mdx/voyageai/index.mdx')),
      translatedAt: '2026-11-03T00:00:00Z',
      provider: 'openai',
      model: 'gpt-5.5',
    };
    const incremental = planSync({ sourceRoot, targetRoot, manifest, scopes: ['voyageai'], mode: 'incremental' });
    expect(incremental.unchanged).toEqual(['content-mdx/voyageai/index.mdx']);
    expect(incremental.translate).toEqual(['content-mdx/voyageai/_references.json']);

    const full = planSync({ sourceRoot, targetRoot, manifest, scopes: ['voyageai'], mode: 'full' });
    expect(full.translate.sort()).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(full.unchanged).toEqual([]);
  });

  it('fails instead of planning removals when the source base is missing', () => {
    const { sourceRoot, targetRoot } = fixture();
    fs.rmSync(path.join(sourceRoot, 'content-mdx'), { recursive: true });
    const manifest = emptyManifest('es', 'src', null);
    expect(() =>
      planSync({ sourceRoot, targetRoot, manifest, scopes: [], mode: 'incremental' }),
    ).toThrow(/Source path does not exist/);
    expect(() =>
      planSync({ sourceRoot, targetRoot, manifest, scopes: ['voyageai'], mode: 'incremental' }),
    ).toThrow(/Source path does not exist/);
  });

  it('fails when a scope is in neither the source nor the target', () => {
    const { sourceRoot, targetRoot } = fixture();
    const manifest = emptyManifest('es', 'src', null);
    expect(() =>
      planSync({ sourceRoot, targetRoot, manifest, scopes: ['voyagai'], mode: 'incremental' }),
    ).toThrow(/Scope "voyagai" is in neither the source nor the target/);
    expect(() =>
      planSync({ sourceRoot, targetRoot, manifest, scopes: ['voyageai', 'voyagai'], mode: 'incremental' }),
    ).toThrow(/Scope "voyagai"/);
  });

  it('plans the union of several scopes and removes orphans only inside them', () => {
    const { sourceRoot, targetRoot } = fixture();
    fs.mkdirSync(path.join(targetRoot, 'content-mdx/atlas'), { recursive: true });
    fs.writeFileSync(path.join(targetRoot, 'content-mdx/atlas/untouched.mdx'), '# Not in scope');
    const plan = planSync({
      sourceRoot,
      targetRoot,
      manifest: emptyManifest('es', 'src', null),
      scopes: ['voyageai', 'other'],
      mode: 'incremental',
    });
    expect(plan.translate).toEqual([
      'content-mdx/other/index.mdx',
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(plan.remove).toEqual(['content-mdx/voyageai/gone.mdx']);
  });

  it('plans a file once when scopes overlap', () => {
    const { sourceRoot, targetRoot } = fixture();
    const plan = planSync({
      sourceRoot,
      targetRoot,
      manifest: emptyManifest('es', 'src', null),
      scopes: ['voyageai', 'voyageai/images'],
      mode: 'incremental',
    });
    expect(plan.translate).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(plan.copy).toEqual([
      'content-mdx/voyageai/_site.json',
      'content-mdx/voyageai/images/a.png',
    ]);
  });

  it('refuses to plan when any one scope is missing from the source but present in the target', () => {
    const { sourceRoot, targetRoot } = fixture();
    fs.rmSync(path.join(sourceRoot, 'content-mdx/voyageai'), { recursive: true });
    expect(() =>
      planSync({
        sourceRoot,
        targetRoot,
        manifest: emptyManifest('es', 'src', null),
        scopes: ['other', 'voyageai'],
        mode: 'incremental',
      }),
    ).toThrow(/Source path does not exist/);
  });

  describe('dir/* scopes', () => {
    function withSubdirs() {
      const f = fixture();
      const write = (root: string, rel: string, body: string) => {
        const p = path.join(root, rel);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, body);
      };
      write(f.sourceRoot, 'content-mdx/voyageai/guide/page.mdx', '# Page');
      write(f.targetRoot, 'content-mdx/voyageai/guide/old.mdx', '# Viejo');
      return f;
    }
    const plan = (f: ReturnType<typeof fixture>, scopes: string[]) =>
      planSync({
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        manifest: emptyManifest('es', 'src', null),
        scopes,
        mode: 'incremental',
      });

    it('plans only the files directly in the directory', () => {
      const result = plan(withSubdirs(), ['voyageai/*']);
      expect(result.translate).toEqual(['content-mdx/voyageai/_references.json', 'content-mdx/voyageai/index.mdx']);
      expect(result.copy).toEqual(['content-mdx/voyageai/_site.json']);
    });

    it('removes only orphans directly in the directory', () => {
      const result = plan(withSubdirs(), ['voyageai/*']);
      expect(result.remove).toEqual(['content-mdx/voyageai/gone.mdx']);
    });

    it('covers a directory exactly once together with its subdirectories', () => {
      const f = withSubdirs();
      const whole = plan(f, ['voyageai']);
      const split = plan(f, ['voyageai/*', 'voyageai/guide', 'voyageai/images']);
      for (const bucket of ['translate', 'copy', 'remove', 'unchanged'] as const) {
        expect(split[bucket]).toEqual(whole[bucket]);
      }
    });

    it('refuses a directory that is in neither tree, or that the source lost', () => {
      const f = withSubdirs();
      expect(() => plan(f, ['nothere/*'])).toThrow(/in neither the source nor the target/);
      fs.rmSync(path.join(f.sourceRoot, 'content-mdx/voyageai'), { recursive: true });
      expect(() => plan(f, ['voyageai/*'])).toThrow(/Source path does not exist but the target does/);
    });

    it('refuses a directory inside an excluded one', () => {
      expect(() =>
        planSync({
          sourceRoot: withSubdirs().sourceRoot,
          targetRoot: withSubdirs().targetRoot,
          manifest: emptyManifest('es', 'src', null),
          scopes: ['voyageai/upcoming/*'],
          exclude: ['upcoming'],
          mode: 'incremental',
        }),
      ).toThrow(/is under "upcoming"/);
    });
  });

  describe('exclude', () => {
    function withUpcoming() {
      const f = fixture();
      const write = (root: string, rel: string, body: string) => {
        const p = path.join(root, rel);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, body);
      };
      write(f.sourceRoot, 'content-mdx/voyageai/upcoming/next.mdx', '# Next');
      write(f.sourceRoot, 'content-mdx/voyageai/upcoming/images/b.png', 'PNG');
      write(f.sourceRoot, 'content-mdx/voyageai/guide/upcoming/nested.mdx', '# Nested');
      write(f.targetRoot, 'content-mdx/voyageai/upcoming/old.mdx', '# Viejo');
      return f;
    }
    const plan = (f: ReturnType<typeof fixture>, scopes: string[], exclude: string[]) =>
      planSync({
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        manifest: emptyManifest('es', 'src', null),
        scopes,
        exclude,
        mode: 'incremental',
      });

    it('skips an excluded directory on both sides, so it is neither planned nor removed', () => {
      const result = plan(withUpcoming(), ['voyageai'], ['upcoming']);
      const all = [...result.translate, ...result.copy, ...result.remove, ...result.unchanged];
      expect(all.filter((rel) => rel.includes('/upcoming/') && !rel.includes('/guide/'))).toEqual([]);
      expect(result.remove).toEqual(['content-mdx/voyageai/gone.mdx']);
    });

    it('plans the directory when nothing is excluded', () => {
      const result = plan(withUpcoming(), ['voyageai'], []);
      expect(result.translate).toContain('content-mdx/voyageai/upcoming/next.mdx');
      expect(result.copy).toContain('content-mdx/voyageai/upcoming/images/b.png');
      expect(result.remove).toContain('content-mdx/voyageai/upcoming/old.mdx');
    });

    it('matches only a directory directly under a docset', () => {
      const result = plan(withUpcoming(), ['voyageai'], ['upcoming']);
      expect(result.translate).toContain('content-mdx/voyageai/guide/upcoming/nested.mdx');
    });

    it('skips the directory when the scope is the whole tree', () => {
      const result = plan(withUpcoming(), [], ['upcoming']);
      expect(result.translate).not.toContain('content-mdx/voyageai/upcoming/next.mdx');
      expect(result.translate).toContain('content-mdx/other/index.mdx');
    });

    it('refuses a scope inside an excluded directory instead of planning nothing', () => {
      expect(() => plan(withUpcoming(), ['voyageai/upcoming'], ['upcoming'])).toThrow(
        /Scope "voyageai\/upcoming" is under "upcoming".*--exclude ""/,
      );
      expect(() => plan(withUpcoming(), ['voyageai/upcoming/images'], ['upcoming'])).toThrow(/is under "upcoming"/);
    });
  });

  describe('englishOnly', () => {
    function withUpcoming() {
      const f = fixture();
      const write = (root: string, rel: string, body: string) => {
        const p = path.join(root, rel);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, body);
      };
      write(f.sourceRoot, 'content-mdx/voyageai/upcoming/next.mdx', '# Next');
      write(f.sourceRoot, 'content-mdx/voyageai/upcoming/_references.json', '{"substitutions":{},"refs":{}}');
      write(f.sourceRoot, 'content-mdx/voyageai/upcoming/images/b.png', 'PNG');
      write(f.sourceRoot, 'content-mdx/voyageai/guide/upcoming/nested.mdx', '# Nested');
      write(f.targetRoot, 'content-mdx/voyageai/upcoming/next.mdx', '# Siguiente');
      write(f.targetRoot, 'content-mdx/voyageai/upcoming/old.mdx', '# Viejo');
      return f;
    }
    const plan = (
      f: ReturnType<typeof fixture>,
      scopes: string[],
      lists: { exclude?: string[]; englishOnly?: string[] },
      manifest = emptyManifest('es', 'src', null),
    ) =>
      planSync({
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        manifest,
        scopes,
        exclude: lists.exclude ?? [],
        englishOnly: lists.englishOnly ?? [],
        mode: 'incremental',
      });

    it('copies mdx, _references.json and images under an English-only directory', () => {
      const result = plan(withUpcoming(), ['voyageai'], { englishOnly: ['upcoming'] });
      expect(result.copy).toEqual(
        expect.arrayContaining([
          'content-mdx/voyageai/upcoming/next.mdx',
          'content-mdx/voyageai/upcoming/_references.json',
          'content-mdx/voyageai/upcoming/images/b.png',
        ]),
      );
      const rest = [...result.translate, ...result.unchanged].filter((rel) => rel.includes('/upcoming/'));
      expect(rest).toEqual(['content-mdx/voyageai/guide/upcoming/nested.mdx']);
    });

    it('copies an English-only file even when the manifest says it is unchanged', () => {
      const f = withUpcoming();
      const rel = 'content-mdx/voyageai/upcoming/next.mdx';
      const manifest = emptyManifest('es', 'src', null);
      manifest.files[rel] = {
        sourceSha256: sha256File(path.join(f.sourceRoot, rel)),
        translatedAt: '2026-12-01T00:00:00Z',
        provider: 'stub',
        model: null,
      };
      const result = plan(f, ['voyageai'], { englishOnly: ['upcoming'] }, manifest);
      expect(result.copy).toContain(rel);
      expect(result.unchanged).not.toContain(rel);
    });

    it('removes target files under an English-only directory that the source lacks', () => {
      const result = plan(withUpcoming(), ['voyageai'], { englishOnly: ['upcoming'] });
      expect(result.remove).toContain('content-mdx/voyageai/upcoming/old.mdx');
    });

    it('lets exclude win when a name is in both lists', () => {
      const result = plan(withUpcoming(), ['voyageai'], { exclude: ['upcoming'], englishOnly: ['upcoming'] });
      const all = [...result.translate, ...result.copy, ...result.remove, ...result.unchanged];
      expect(all.filter((rel) => rel.includes('/upcoming/') && !rel.includes('/guide/'))).toEqual([]);
    });

    it('allows a scope inside an English-only directory', () => {
      const result = plan(withUpcoming(), ['voyageai/upcoming'], { englishOnly: ['upcoming'] });
      expect(result.copy).toContain('content-mdx/voyageai/upcoming/next.mdx');
      expect(result.translate).toEqual([]);
    });
  });
});
