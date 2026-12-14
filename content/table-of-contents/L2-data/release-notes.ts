import type { TocItem } from '../types';
import manualVersions from '../version-arrays/server-docs/manual';

const tocData: TocItem[] = [
  {
    label: 'Server Release Notes',
    contentSite: 'docs',
    url: '/docs/:version/release-notes',
    collapsible: true,
    items: [
      {
        label: '9.1 (Upcoming)',
        contentSite: 'docs',
        url: '/docs/:version/release-notes/9.1',
        collapsible: true,
        versions: { includes: ['upcoming'] },
        items: [
          {
            label: 'Compatibility Changes',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.1-compatibility',
          },
          {
            label: 'Changelog',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.1-changelog',
          },
        ],
      },
      {
        label: '9.0 (Stable Release)',
        contentSite: 'docs',
        url: '/docs/:version/release-notes/9.0',
        collapsible: true,
        versions: { excludes: manualVersions.before('v9.0') },
        items: [
          {
            label: 'Compatibility Changes',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.0-compatibility',
          },
          {
            label: 'Upgrade 8.3 to 9.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.0-upgrade',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-upgrade-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-upgrade-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-upgrade-sharded-cluster',
              },
            ],
          },
          {
            label: 'Upgrade 8.0 to 9.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.0-upgrade-from-8.0',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-upgrade-from-8.0-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-upgrade-from-8.0-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-upgrade-from-8.0-sharded-cluster',
              },
            ],
          },
          {
            label: 'Downgrade 9.0 to 8.3',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.0-downgrade',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-downgrade-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-downgrade-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-downgrade-sharded-cluster',
              },
            ],
          },
          {
            label: 'Downgrade 9.0 to 8.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.0-downgrade-to-8.0',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-downgrade-to-8.0-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-downgrade-to-8.0-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/9.0-downgrade-to-8.0-sharded-cluster',
              },
            ],
          },
          {
            label: 'Changelog',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/9.0-changelog',
          },
        ],
      },
      {
        label: '8.3',
        contentSite: 'docs',
        url: '/docs/:version/release-notes/8.3',
        collapsible: true,
        versions: { excludes: manualVersions.before('v8.3') },
        items: [
          {
            label: 'Compatibility Changes',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.3-compatibility',
          },
          {
            label: 'Upgrade 8.2 to 8.3',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.3-upgrade',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-upgrade-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-upgrade-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-upgrade-sharded-cluster',
              },
            ],
          },
          {
            label: 'Upgrade 8.0 to 8.3',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.3-upgrade-from-8.0',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-upgrade-from-8.0-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-upgrade-from-8.0-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-upgrade-from-8.0-sharded-cluster',
              },
            ],
          },
          {
            label: 'Downgrade 8.3 to 8.2',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.3-downgrade',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-downgrade-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-downgrade-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-downgrade-sharded-cluster',
              },
            ],
          },
          {
            label: 'Downgrade 8.3 to 8.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.3-downgrade-to-8.0',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-downgrade-to-8.0-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-downgrade-to-8.0-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.3-downgrade-to-8.0-sharded-cluster',
              },
            ],
          },
          {
            label: 'Changelog',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.3-changelog',
          },
        ],
      },
      {
        label: '8.0',
        contentSite: 'docs',
        url: '/docs/:version/release-notes/8.0',
        collapsible: true,
        versions: { excludes: manualVersions.before('v8.0') },
        items: [
          {
            label: 'Compatibility Changes',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.0-compatibility',
            versions: { excludes: manualVersions.before('v8.0') },
          },
          {
            label: 'Upgrade 7.0 to 8.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.0-upgrade',
            versions: { excludes: manualVersions.before('v8.0') },
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.0-upgrade-standalone',
                versions: { excludes: manualVersions.before('v8.0') },
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.0-upgrade-replica-set',
                versions: { excludes: manualVersions.before('v8.0') },
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/8.0-upgrade-sharded-cluster',
                versions: { excludes: manualVersions.before('v8.0') },
              },
            ],
          },
          {
            label: 'Downgrade 8.0 to 7.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.0-downgrade',
            versions: { excludes: manualVersions.before('v8.0') },
          },
          {
            label: 'Changelog',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/8.0-changelog',
            versions: { excludes: manualVersions.before('v8.0') },
          },
        ],
      },
      {
        label: '7.0',
        contentSite: 'docs',
        url: '/docs/:version/release-notes/7.0',
        collapsible: true,
        items: [
          {
            label: 'Compatibility Changes',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/7.0-compatibility',
          },
          {
            label: 'Upgrade 6.0 to 7.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/7.0-upgrade',
            collapsible: true,
            items: [
              {
                label: 'Standalone',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/7.0-upgrade-standalone',
              },
              {
                label: 'Replica Set',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/7.0-upgrade-replica-set',
              },
              {
                label: 'Sharded Cluster',
                contentSite: 'docs',
                url: '/docs/:version/release-notes/7.0-upgrade-sharded-cluster',
              },
            ],
          },
          {
            label: 'Downgrade 7.0 to 6.0',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/7.0-downgrade',
          },
          {
            label: 'Changelog',
            contentSite: 'docs',
            url: '/docs/:version/release-notes/7.0-changelog',
          },
        ],
      },
      {
        label: 'Versioning',
        contentSite: 'docs',
        url: '/docs/:version/reference/versioning',
      },
    ],
  },
  {
    label: 'Atlas Release Notes',
    contentSite: 'cloud-docs',
    url: '/docs/atlas/release-notes',
    collapsible: true,
    items: [
      {
        label: 'Atlas',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/release-notes/changelog',
      },
      {
        label: 'Atlas Data Federation',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/release-notes/data-federation',
      },
      {
        label: 'Atlas Kubernetes Operator',
        isExternal: true,
        url: 'https://www.mongodb.com/docs/atlas/operator/current/ak8so-changelog/',
      },
      {
        label: 'Atlas Stream Processing',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/changelog',
      },
      {
        label: 'MongoDB Charts',
        isExternal: true,
        url: 'https://www.mongodb.com/docs/charts/release-notes/',
      },
    ],
  },
  {
    label: 'Search & Vector Search Release Notes',
    contentSite: 'cloud-docs',
    collapsible: true,
    items: [
      {
        label: 'Atlas',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/search-changelog',
      },
      {
        label: 'Self-Managed',
        contentSite: 'vector-search',
        url: '/docs/search/self-managed/:version/release-notes',
      },
    ],
  },
];

export default tocData;
