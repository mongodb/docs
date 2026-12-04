import { shouldPublishArtifacts } from '../../src/handleEnvs';

describe('shouldPublishArtifacts', () => {
  it('allows the publish environments when no locale is set', () => {
    expect(shouldPublishArtifacts({ ENV: 'dotcomprd' })).toBe(true);
    expect(shouldPublishArtifacts({ ENV: 'dotcomstg' })).toBe(true);
  });

  it('refuses the non-publish environments', () => {
    expect(shouldPublishArtifacts({ ENV: 'prd' })).toBe(false);
    expect(shouldPublishArtifacts({ ENV: 'stg' })).toBe(false);
    expect(shouldPublishArtifacts({})).toBe(false);
  });

  it('refuses every locale build, whatever the environment', () => {
    expect(shouldPublishArtifacts({ ENV: 'dotcomprd', DOCS_LOCALE: 'es' })).toBe(false);
    expect(shouldPublishArtifacts({ ENV: 'dotcomstg', DOCS_LOCALE: 'es' })).toBe(false);
  });

  it('allows publishing for an English site configured with DOCS_LOCALE=en-us', () => {
    expect(shouldPublishArtifacts({ ENV: 'dotcomprd', DOCS_LOCALE: 'en-us' })).toBe(true);
    expect(shouldPublishArtifacts({ ENV: 'dotcomstg', DOCS_LOCALE: 'en-us' })).toBe(true);
  });
});
