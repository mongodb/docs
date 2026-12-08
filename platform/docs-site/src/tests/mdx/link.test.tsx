import { render } from '@testing-library/react';
import { Link } from '@/mdx-components/Link';
import { TestWrapper } from '../utils/test-wrapper';
import { useSnootyMetadata } from '@/utils/use-snooty-metadata';

import { sameProjectHref } from '@/utils/base-path';

jest.mock('@/utils/use-snooty-metadata', () => ({
  useSnootyMetadata: jest.fn(),
}));

jest.mock('@/utils/base-path', () => ({
  ...jest.requireActual('@/utils/base-path'),
  sameProjectHref: jest.fn(() => null),
}));

beforeAll(() => {
  (useSnootyMetadata as jest.Mock).mockImplementation(() => ({ project: 'docs-node', branch: 'v4.9' }));
});

const setup = ({ text, ...rest }: { text: string; [key: string]: unknown }) => {
  return render(
    <TestWrapper>
      <Link {...rest}>{text}</Link>
    </TestWrapper>,
  );
};

describe('Link component renders a variety of strings correctly', () => {
  it('empty string', () => {
    const tree = setup({ to: '', text: 'Empty string' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('external URL', () => {
    const tree = setup({ to: 'http://mongodb.com', text: 'MongoDB Company' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('external MDB docs URL', () => {
    const tree = setup({ to: 'https://www.mongodb.com/docs/atlas/', text: 'MongoDB Atlas Docs' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('external MDB non-docs URL', () => {
    const tree = setup({ to: 'https://account.mongodb.com/account/', text: 'MongoDB Atlas Registration Page' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('external non-MDB docs URL', () => {
    const tree = setup({ to: 'https://safety.google/authentication/', text: 'Google 2-Step Verification' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('external URL with hidden external icon', () => {
    const tree = setup({ to: 'http://mongodb.com', hideExternalIcon: true, text: 'MongoDB Company' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('internal link', () => {
    const tree = setup({ to: 'drivers/c', text: 'C Driver', className: 'test-class' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('internal link with hash', () => {
    const tree = setup({ to: 'drivers/pymongo#installation', text: 'C Driver', className: 'test-class' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('internal link query param', () => {
    const tree = setup({ to: 'drivers/ruby?site=drivers', text: 'C Driver', className: 'test-class' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('internal link that already includes trailing slash', () => {
    const tree = setup({ to: 'drivers/nodejs/#installation', text: 'C Driver', className: 'test-class' });
    expect(tree.asFragment()).toMatchSnapshot();
  });

  // A sidenav symlink points at another docs property. It is a mongodb.com URL,
  // so the plain external heuristic would suppress its icon; isSidenav forces
  // Via's external glyph while keeping navigation in the same tab.
  it('sidenav symlink to another docs property', () => {
    const tree = setup({ to: 'https://www.mongodb.com/docs/atlas/', isSidenav: true, text: 'Atlas' });
    const anchor = tree.container.querySelector('a');
    expect(anchor).toHaveAttribute('target', '_self');
    expect(anchor?.querySelector('svg')).toBeInTheDocument();
    expect(tree.asFragment()).toMatchSnapshot();
  });

  it('sidenav link to a relative path is not a symlink', () => {
    const tree = setup({ to: 'drivers/c', isSidenav: true, text: 'C Driver' });
    expect(tree.container.querySelector('svg')).not.toBeInTheDocument();
  });

  it('identfies mailto links as external urls', () => {
    const tree = setup({ to: 'mailto:docs@mongodb.com', text: 'docs@mongodb.com' });
    expect(tree.asFragment()).toMatchSnapshot();
  });
});

describe('Link component same-deploy links', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_DOCS_BASE_PATH = '/docs/atlas';
    (sameProjectHref as jest.Mock).mockImplementation((href: string) => href.replace(/^\/docs\/atlas/, ''));
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_DOCS_BASE_PATH;
    (sameProjectHref as jest.Mock).mockImplementation(() => null);
  });

  it('uses client-side navigation for a link without a hash', () => {
    const tree = setup({ to: '/docs/atlas/reference/alert-conditions', text: 'Alert Conditions' });
    expect(tree.container.querySelector('a')).toHaveAttribute('href', '/reference/alert-conditions');
  });

  it('uses a full navigation for a link with a hash', () => {
    const tree = setup({
      to: '/docs/atlas/reference/alert-conditions#std-label-atlas-infinite-alerts',
      text: 'Atlas Infinite Alerts',
    });
    expect(tree.container.querySelector('a')).toHaveAttribute(
      'href',
      '/docs/atlas/reference/alert-conditions/#std-label-atlas-infinite-alerts',
    );
  });
});

describe('Link component on a locale build', () => {
  const basePath = '/es/docs/voyageai';

  beforeEach(() => {
    process.env.NEXT_PUBLIC_DOCS_BASE_PATH = basePath;
    process.env.NEXT_PUBLIC_DOCS_PREFIXES = JSON.stringify(['/docs/voyageai', basePath]);
    jest.resetModules();
    const actual = jest.requireActual('@/utils/base-path');
    (sameProjectHref as jest.Mock).mockImplementation(actual.sameProjectHref);
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_DOCS_BASE_PATH;
    delete process.env.NEXT_PUBLIC_DOCS_PREFIXES;
    (sameProjectHref as jest.Mock).mockImplementation(() => null);
  });

  it('keeps the locale in a link with a hash', () => {
    const tree = setup({ to: '/docs/voyageai/quickstart/#install', text: 'Quickstart' });
    expect(tree.container.querySelector('a')).toHaveAttribute('href', '/es/docs/voyageai/quickstart/#install');
  });

  it('leaves a cross-deploy link with a hash unchanged', () => {
    const tree = setup({ to: '/docs/atlas/cluster/#install', text: 'Cluster' });
    expect(tree.container.querySelector('a')).toHaveAttribute('href', '/docs/atlas/cluster/#install');
  });
});
