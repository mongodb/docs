import type { L1TocItem } from '../types';

export const toc: L1TocItem[] = [
  {
    label: 'Mongosync',
    contentSite: 'mongosync',
    url: '/docs/mongosync/',
    items: [
      {
        label: 'MongoDB Mongosync',
        contentSite: 'mongosync',
        group: true,
        versionDropdown: true,
        items: [
          {
            label: 'Overview',
            contentSite: 'mongosync',
            url: '/docs/mongosync/:version',
          },
          {
            label: 'Quickstart',
            contentSite: 'mongosync',
            url: '/docs/mongosync/:version/quickstart',
          },
          {
            label: 'About mongosync',
            contentSite: 'mongosync',
            url: '/docs/mongosync/:version/about-mongosync',
          },
          {
            label: 'Install',
            contentSite: 'mongosync',
            collapsible: true,
            items: [
              {
                label: 'Linux',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/installation/install-on-linux',
              },
              {
                label: 'macOS',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/installation/install-on-macos',
              },
              {
                label: 'Verify Packages',
                contentSite: 'mongosync',
                collapsible: true,
                items: [
                  {
                    label: 'macOS',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/installation/verify/macos',
                  },
                  {
                    label: 'Linux',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/installation/verify/gpg',
                  },
                  {
                    label: 'RHEL',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/installation/verify/rpm',
                  },
                ],
              },
            ],
          },
          {
            label: 'Connect',
            contentSite: 'mongosync',
            collapsible: true,
            items: [
              {
                label: 'Atlas Clusters',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/connecting/atlas-to-atlas',
              },
              {
                label: 'Self-Managed Clusters',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/connecting/onprem-to-onprem',
              },
              {
                label: 'Self-Managed Cluster to Atlas',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/connecting/onprem-to-atlas',
              },
            ],
          },
          {
            label: 'Cluster Topologies',
            contentSite: 'mongosync',
            collapsible: true,
            url: '/docs/mongosync/:version/topologies',
            items: [
              {
                label: 'Replica Set to Sharded Cluster',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/topologies/rs-to-sharded',
              },
              {
                label: 'Two Sharded Clusters',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/topologies/multiple-mongosyncs',
              },
            ],
          },
          {
            label: 'Reference',
            contentSite: 'mongosync',
            collapsible: true,
            url: '/docs/mongosync/:version/reference',
            items: [
              {
                label: 'mongosync',
                contentSite: 'mongosync',
                collapsible: true,
                url: '/docs/mongosync/:version/reference/mongosync-binary',
                items: [
                  {
                    label: 'Behavior',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/mongosync-behavior',
                  },
                ],
              },
              {
                label: 'Configuration',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/configuration',
              },
              {
                label: 'mongosync API Endpoints',
                contentSite: 'mongosync',
                collapsible: true,
                items: [
                  {
                    label: 'start',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/api/start',
                  },
                  {
                    label: 'progress',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/api/progress',
                  },
                  {
                    label: 'pause',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/api/pause',
                  },
                  {
                    label: 'resume',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/api/resume',
                  },
                  {
                    label: 'commit',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/api/commit',
                  },
                  {
                    label: 'reverse',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/api/reverse',
                  },
                ],
              },
              {
                label: 'mongosync States',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/mongosync-states',
              },
              {
                label: 'Filtered Migration',
                contentSite: 'mongosync',
                collapsible: true,
                url: '/docs/mongosync/:version/reference/collection-level-filtering',
                items: [
                  {
                    label: 'Regular Expressions',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/collection-level-filtering/filter-regex',
                  },
                ],
              },
              {
                label: 'Authentication Using Workload Identity Federation',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/authentication',
              },
              {
                label: 'oplog Sizing',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/oplog-sizing',
              },
              {
                label: 'Finalize Cutover Process',
                contentSite: 'mongosync',
                collapsible: true,
                url: '/docs/mongosync/:version/reference/cutover-process',
                items: [
                  {
                    label: 'Migrate Persistent Query Settings',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/c2c-migrate-pqs',
                  },
                ],
              },
              {
                label: 'Restart Mongosync',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/restart-mongosync',
              },
              {
                label: 'Reverse Migration Direction',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reverse-sync',
              },
              {
                label: 'Limitations',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/limitations',
              },
              {
                label: 'Logging',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/logging',
              },
              {
                label: 'Metrics',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/metrics/',
              },
              {
                label: 'User Permissions',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/permissions',
              },
              {
                label: 'Telemetry',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/telemetry',
              },
              {
                label: 'Data Transfer Verification',
                contentSite: 'mongosync',
                collapsible: true,
                url: '/docs/mongosync/:version/reference/verification',
                items: [
                  {
                    label: 'Use Embedded Verifier',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/verification/embedded',
                  },
                  {
                    label: 'Use Document Counts',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/verification/count',
                  },
                  {
                    label: 'Use Hash Comparison',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/verification/hash',
                  },
                  {
                    label: 'Use Migration Verifier',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/verification/verifier',
                  },
                  {
                    label: 'Verifying Data with Custom Scripts',
                    contentSite: 'mongosync',
                    url: '/docs/mongosync/:version/reference/verification/custom-manual',
                  },
                ],
              },
              {
                label: 'Versioning',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/versioning',
              },
              {
                label: 'Version Compatibility',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/reference/supported-server-version',
              },
            ],
          },
          {
            label: 'Release Notes',
            contentSite: 'mongosync',
            collapsible: true,
            url: '/docs/mongosync/:version/release-notes',
            items: [
              {
                label: '1.23',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/release-notes/1.23',
                versions: {
                  excludes: ['v1.20', 'v1.21', 'v1.22'],
                },
              },
              {
                label: '1.22',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/release-notes/1.22',
                versions: {
                  excludes: ['v1.20', 'v1.21'],
                },
              },
              {
                label: '1.21',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/release-notes/1.21',
                versions: {
                  excludes: ['v1.20'],
                },
              },
              {
                label: '1.20',
                contentSite: 'mongosync',
                url: '/docs/mongosync/:version/release-notes/1.20',
              },
            ],
          },
          {
            label: 'FAQ',
            contentSite: 'mongosync',
            url: '/docs/mongosync/:version/faq',
          },
        ],
      },
    ],
  },
];
