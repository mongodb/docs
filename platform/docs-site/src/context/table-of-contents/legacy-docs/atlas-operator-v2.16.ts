import type { L1TocItem } from '../types';

export const toc: L1TocItem[] = [
  {
    label: 'Legacy Docs',
    contentSite: 'atlas-operator',
    url: '/docs/atlas/operator/v2.16/',
    items: [
      {
        label: 'Atlas Kubernetes Operator',
        contentSite: 'atlas-operator',
        group: true,
        items: [
          {
            label: 'Get Started',
            contentSite: 'atlas-operator',
            collapsible: true,
            url: '/docs/atlas/operator/v2.16/ak8so-get-started',
            items: [
              {
                label: 'Quick Start',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-quick-start',
              },
              {
                label: 'Verify Package Integrity',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-verify-packages',
              },
              {
                label: 'Helm Charts Quick Start',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-quick-start-helm',
              },
              {
                label: 'Atlas for Government',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-for-gov',
              },
              {
                label: 'Independent Custom Resource Definitions',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-independent-crd',
              },
              {
                label: 'Migrate Parameters to CRDs',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/migrate-parameter-to-resource',
              },
              {
                label: 'Compatibility',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-compatibility',
              },
              {
                label: 'Metrics',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-metrics',
              },
            ],
          },
          {
            label: 'Atlas Access',
            contentSite: 'atlas-operator',
            collapsible: true,
            url: '/docs/atlas/operator/v2.16/configure-ak8so-access-to-atlas',
            items: [
              {
                label: 'Secret Storage',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-secret-storage',
              },
              {
                label: 'Network Peering',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-network-peering',
              },
              {
                label: 'Private Endpoints',
                contentSite: 'atlas-operator',
                collapsible: true,
                url: '/docs/atlas/operator/v2.16/ak8so-private-link',
                items: [
                  {
                    label: 'Dedicated',
                    contentSite: 'atlas-operator',
                    url: '/docs/atlas/operator/v2.16/ak8so-private-link-dedicated',
                  },
                  {
                    label: 'Federated',
                    contentSite: 'atlas-operator',
                    url: '/docs/atlas/operator/v2.16/ak8so-private-link-datafederation',
                  },
                ],
              },
              {
                label: 'Service Accounts',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-service-accounts',
              },
              {
                label: 'Cloud Provider Integrations',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-unified-access',
              },
              {
                label: 'Custom Database Roles',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlascustomrole-custom-resource',
              },
              {
                label: 'X.509',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-x509',
              },
              {
                label: 'Encrypt Data',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-encryption-at-rest-customer-keys',
              },
              {
                label: 'Federated Authentication',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-configure-federated-authentication',
              },
              {
                label: 'Teams',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-configure-teams',
              },
            ],
          },
          {
            label: 'Dry Run',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-dry-run',
          },
          {
            label: 'Import Projects',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-import-projects',
          },
          {
            label: 'Data Federation',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-set-up-data-federation',
          },
          {
            label: 'Atlas Search',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-create-atlas-search-index',
          },
          {
            label: 'Atlas Vector Search',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-create-vector-search-index',
          },
          {
            label: 'Atlas Stream Processing',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-stream-processing',
          },
          {
            label: 'Atlas Cluster Backup',
            contentSite: 'atlas-operator',
            collapsible: true,
            url: '/docs/atlas/operator/v2.16/ak8so-back-up-deployment',
            items: [
              {
                label: 'Compliance Policies',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-bcp',
              },
            ],
          },
          {
            label: 'Monitor Deployments',
            contentSite: 'atlas-operator',
            collapsible: true,
            url: '/docs/atlas/operator/v2.16/ak8so-monitoring',
            items: [
              {
                label: 'Project Alerts',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-alert-configurations',
              },
              {
                label: 'Audit Logs',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-configure-audit-logs',
              },
              {
                label: 'Third-Party Services',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ak8so-integrate-third-party',
              },
            ],
          },
          {
            label: 'Custom Resources',
            contentSite: 'atlas-operator',
            collapsible: true,
            url: '/docs/atlas/operator/v2.16/custom-resources',
            items: [
              {
                label: 'AtlasProject',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasproject-custom-resource',
              },
              {
                label: 'AtlasDeployment',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasdeployment-custom-resource',
              },
              {
                label: 'AtlasDatabaseUser',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasdatabaseuser-custom-resource',
              },
              {
                label: 'AtlasBackupPolicy',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasbackuppolicy-custom-resource',
              },
              {
                label: 'AtlasBackupSchedule',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasbackupschedule-custom-resource',
              },
              {
                label: 'AtlasCustomRoles',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlascustomrole-custom-resource',
              },
              {
                label: 'AtlasIPAccessList',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasipaccesslist-custom-resource',
              },
              {
                label: 'AtlasNetworkContainer',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasnetworkcontainer-custom-resource',
              },
              {
                label: 'AtlasNetworkPeering',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasnetworkpeering-custom-resource',
              },
              {
                label: 'AtlasOrgSettings',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasorgsettings-custom-resource',
              },
              {
                label: 'AtlasPrivateEndpoint',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasprivateendpoint-custom-resource',
              },
              {
                label: 'AtlasSearchIndexConfig',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlassearchindexconfig-custom-resource',
              },
              {
                label: 'AtlasStreamConnection',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasstreamconnection-custom-resource',
              },
              {
                label: 'AtlasStreamWorkspace',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasstreamworkspace-custom-resource',
              },
              {
                label: 'AtlasThirdPartyIntegration',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasthirdpartyintegration-custom-resource',
              },
              {
                label: 'AtlasBackupCompliance',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/bcp-custom-resource',
              },
              {
                label: 'AtlasTeam',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasteam-custom-resource',
              },
              {
                label: 'AtlasDataFederation',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasdatafederation-custom-resource',
              },
              {
                label: 'AtlasFederatedAuth',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/atlasfederatedauth-custom-resource',
              },
            ],
          },
          {
            label: 'OpenAPI Custom Resources',
            contentSite: 'atlas-operator',
            collapsible: true,
            url: '/docs/atlas/operator/v2.16/generated-crds-overview',
            items: [
              {
                label: 'Group',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/group-custom-resource',
              },
              {
                label: 'Cluster',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/cluster-custom-resource',
              },
              {
                label: 'IpaccessListEntry',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/ipaccesslistentry-custom-resource',
              },
              {
                label: 'FlexCluster',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/flexcluster-custom-resource',
              },
              {
                label: 'DatabaseUser',
                contentSite: 'atlas-operator',
                url: '/docs/atlas/operator/v2.16/databaseuser-custom-resource',
              },
            ],
          },
          {
            label: 'Flex to Dedicated Migration',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/flex-to-dedicated-migration',
          },
          {
            label: 'Production Notes',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/production-notes',
          },
          {
            label: 'Changelog',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/ak8so-changelog',
          },
          {
            label: 'Upgrade from v1.x to v2.x',
            contentSite: 'atlas-operator',
            url: '/docs/atlas/operator/v2.16/upgrade-ako-v1-to-v2',
          },
        ],
      },
    ],
  },
];
