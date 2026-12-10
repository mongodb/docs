import type { TocItem } from '../types';

// Shared child items for the two Multi-Cluster Architecture entries:
// the landing page was renamed from multi-cluster(.txt) to overview(.txt)
// in v1.12, so v1.10 and v1.11 need a version-scoped duplicate entry.
const multiClusterArchItems: TocItem[] = [
  {
    label: 'GKE Clusters',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/gke-clusters',
  },
  {
    label: 'Istio Service Mesh',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/istio-service-mesh',
  },
  {
    label: 'TLS Certificates',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/ca-certs',
  },
  {
    label: 'Deploy the Operator',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/deploy-operator',
  },
  {
    label: 'Multi-Cluster Ops Manager',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/multi-cluster-om',
  },
  {
    label: 'Multi-Cluster Replica Sets',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/multi-cluster-replica-sets',
  },
  {
    label: 'Multi-Cluster Sharded Cluster',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/multi-cluster-sharded-cluster',
  },
];

const multiClusterNoMeshArchItems: TocItem[] = [
  {
    label: 'GKE Clusters',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/gke-clusters-no-mesh',
  },
  {
    label: 'External DNS',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/external-dns-no-mesh',
  },
  {
    label: 'Deploy the Operator',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/deploy-operator-no-mesh',
  },
  {
    label: 'TLS Certificates',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/ca-certs-no-mesh',
  },
  {
    label: 'Multi-Cluster Ops Manager',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/multi-cluster-om-no-mesh',
  },
  {
    label: 'Multi-Cluster Replica Sets',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/multi-cluster-replica-sets-no-mesh',
  },
  {
    label: 'Multi-Cluster Sharded Cluster',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/multi-cluster-sharded-cluster-no-mesh',
  },
];

const mckUpcoming: TocItem[] = [
  {
    label: 'Quick Start',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/kind-quick-start',
  },
  {
    label: 'Architecture',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/tutorial/plan-k8s-op-architecture',
    collapsible: true,
    items: [
      {
        label: 'MongoDB Custom Resource Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/arch-mdb-resources',
      },
      {
        label: 'Ops Manager Custom Resource Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/arch-om-resources',
      },
      {
        label: 'Multi-Cluster Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/arch-multi-cluster',
      },
      {
        label: 'MongoDB Search Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/arch-search',
      },
      {
        label: 'MongoDB Vector Search Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/arch-vector-search',
      },
    ],
  },
  {
    label: 'Best Practices',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/tutorial/plan-k8s-op-considerations',
  },
  {
    label: 'Install',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/installation',
    collapsible: true,
    items: [
      {
        label: 'Prerequisites',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/plan-k8s-op-prerequisites',
      },
      {
        label: 'Configure the Operator',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/plan-k8s-operator-install',
      },
      {
        label: 'Compatibility',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/plan-k8s-op-compatibility',
      },
      {
        label: 'Container Images',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/plan-k8s-op-container-images',
      },
      {
        label: 'Deploy the Operator',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/install-k8s-operator',
      },
      {
        label: 'Migrate',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/migrate-to-mck',
      },
      {
        label: 'Verify Package Integrity',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/verify-mongodb-packages',
      },
      {
        label: 'Upgrade',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/upgrade',
      },
      {
        label: 'Upgrade Enterprise',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/upgrade-k8s-operator',
      },
      {
        label: 'Migrate from Ubuntu to UBI',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/migrate-k8s-images',
      },
    ],
  },
  {
    label: 'OpenShift Tutorials',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/openshift-tutorials',
    collapsible: true,
    items: [
      {
        label: 'Quick Start',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/openshift-quick-start',
      },
      {
        label: 'Deploy in Restricted Network',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/restricted-network-tutorial',
      },
    ],
  },
  {
    label: 'Deploy Ops Manager',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/om-resources',
    collapsible: true,
    items: [
      {
        label: 'Configure the Ops Manager Custom Resource',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-ops-manager-cr',
      },
      {
        label: 'Use Remote Mode',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-om-container-remote-mode',
      },
      {
        label: 'Use Local Mode',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-om-container-local-mode',
      },
      {
        label: 'Configure Queryable Backups',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-om-queryable-backups',
      },
      {
        label: 'Configure KMIP Backup Encryption',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-kmip-backup-encryption',
      },
      {
        label: 'Configure File System Backup',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-file-store',
      },
      {
        label: 'Configure cert-manager',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/cert-manager-integration',
      },
      {
        label: 'Manage the Ops Manager License',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/manage-om-license',
        versions: { includes: ['upcoming', 'current'] },
      },
      {
        label: 'Deploy the Ops Manager Custom Resource',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-om-container',
      },
      {
        label: 'Deploy on Multiple Clusters',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-om-multi-cluster',
      },
      {
        label: 'Back Up the Application Database',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/om-appdb-backup',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
      {
        label: 'Deploy with an External Application Database',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-om-external-appdb',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
      {
        label: 'Deploy a Multi-Cluster External Application Database',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-om-external-appdb-multi-cluster',
        versions: { includes: ['upcoming', 'current', 'v1.15', 'v1.16'] },
      },
      {
        label: 'Migrate to an External Application Database',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/migrate-appdb-to-external',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
      {
        label: 'Return to an Internal Application Database',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/migrate-appdb-to-internal',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
      {
        label: 'Upgrade',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/upgrade-om-version',
      },
      {
        label: 'Disaster Recovery',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/disaster-recovery-om-appdb',
      },
      {
        label: 'Recover Available Cluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/recover-om-appdb-yes-k8sop-cluster',
      },
      {
        label: 'Recover Failed Cluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/recover-om-appdb-no-k8sop-cluster',
      },
      {
        label: 'Recover Lost Majority Replica Set',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/recover-appdb-forced-reconfig',
      },
    ],
  },
  {
    label: 'Deploy Database Resources',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/mdb-resources',
    collapsible: true,
    items: [
      {
        label: 'Configure the MongoDB Custom Resource',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-mdb-cr',
      },
      {
        label: 'Create Credentials',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/create-operator-credentials',
      },
      {
        label: 'Create One Project',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/create-project-using-configmap',
      },
      {
        label: 'Generate X.509 Certificates',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/create-x509-client-certs',
      },
      {
        label: 'Secure Client Connections',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/secure-client-connections',
      },
      {
        label: 'Use LDAP',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/secure-ldap-auth',
      },
      {
        label: 'Use X.509',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/secure-x509-auth',
      },
      {
        label: 'Use X.509 with Internal Authentication',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/secure-internal-auth',
      },
      {
        label: 'Use OIDC',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/secure-oidc-auth',
      },
      {
        label: 'Configure Backups',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/back-up-mdb-resources',
      },
      {
        label: 'Configure Topology',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-mongodb-cluster-topology',
      },
      {
        label: 'Configure Storage Options',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/configure-mongodb-specific-storage',
      },
      {
        label: 'Deploy the MongoDB Custom Resource',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/deploy',
      },
      {
        label: 'Standalone Instance',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-standalone',
      },
      {
        label: 'Replica Set',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-replica-set',
      },
      {
        label: 'Sharded Cluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-sharded-cluster',
      },
      {
        label: 'Use with Prometheus',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/deploy-prometheus',
      },
      {
        label: 'Migrate a Standalone to a One-Member Replica Set',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/migrate-standalone-to-replica-set',
        versions: { includes: ['upcoming', 'current', 'v1.15', 'v1.16'] },
      },
      {
        label: 'Migrate a Self-Managed Deployment to Kubernetes',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/migration-om-to-kubernetes',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
        collapsible: true,
        items: [
          {
            label: 'Overview',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-overview',
          },
          {
            label: 'Limitations',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-limitations',
          },
          {
            label: 'Prerequisites',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-prerequisites',
          },
          {
            label: 'Dry Run',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-dry-run',
          },
          {
            label: 'TLS Configuration',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-tls',
          },
          {
            label: 'Network Requirements',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-network',
          },
          {
            label: 'Replica Set',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-replica-set',
          },
          {
            label: 'Sharded Cluster',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-sharded-cluster',
          },
          {
            label: 'MCK-to-MCK Migration',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-mck-to-mck',
          },
          {
            label: 'MongoDB Search Interaction',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/tutorial/migration-om-to-k8s-search',
          },
        ],
      },
      {
        label: 'Edit',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/edit-deployment',
      },
      {
        label: 'Upgrade MongoDB',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/upgrade-mdb-version',
      },
      {
        label: 'Scale Deployment',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/scale-resources',
      },
      {
        label: 'Increase Storage',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/resize-pv-storage',
      },
      {
        label: 'Manage Users',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/manage-users',
      },
      {
        label: 'Use LDAP',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/manage-database-users-ldap',
      },
      {
        label: 'Use SCRAM',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/manage-database-users-scram',
      },
      {
        label: 'Use X.509',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/manage-database-users-x509',
      },
      {
        label: 'Use OIDC',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/manage-database-users-oidc',
      },
      {
        label: 'Connect',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/connect',
      },
      {
        label: 'Inside Kubernetes',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/connect-from-inside-k8s',
      },
      {
        label: 'Outside Kubernetes',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/connect-from-outside-k8s',
      },
    ],
  },
  {
    label: 'Operator-Managed Certificates',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/operator-managed-certificates',
    collapsible: true,
    versions: { excludes: ['v1.9', 'v1.10', 'v1.11', 'v1.12', 'v1.13'] },
    items: [
      {
        label: 'MongoDB Resources',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/operator-managed-certificates-mdb-resources',
      },
      {
        label: 'Ops Manager Resources',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/operator-managed-certificates-om-resources',
      },
      {
        label: 'Application Client Certificates',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/operator-managed-certificates-client-certs',
      },
      {
        label: 'Migrate to Operator-Managed Certificates',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/operator-managed-certificates-migration',
      },
      {
        label: 'Rotate Certificate Authorities',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/operator-managed-certificates-rotation',
      },
      {
        label: 'FAQ',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/operator-managed-certificates-faq',
      },
    ],
  },
  {
    label: 'Deploy Search & Vector Search',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/fts-vs-deployment',
    collapsible: true,
    items: [
      {
        label: 'Supported Topologies',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/fts-vs/deployment/supported-topologies',
      },
      {
        label: 'Compatibility and Requirements',
        contentSite: 'mck',
        url: 'https://www.mongodb.com/docs/search/self-managed/current/deployment/compatibility-requirements',
      },
      {
        label: 'Resource Planning and Sizing',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/fts-vs/deployment/resource-planning-sizing',
      },
      {
        label: 'Install with Community and Enterprise Edition',
        contentSite: 'mck',
        collapsible: true,
        items: [
          {
            label: 'Single-Cluster Installation',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/deployment/single-cluster-installation',
          },
          {
            label: 'Multi-Cluster Installation',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/deployment/multi-cluster-installation',
            versions: { excludes: ['v1.9'] },
          },
          {
            label: 'Verify Package Integrity',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/deployment/verify-package-integrity',
          },
          {
            label: 'Connect and Verify',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/deployment/connect-verify',
          },
          {
            label: 'Upgrade or Downgrade',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/deployment/upgrade-downgrade',
            versions: { excludes: ['v1.9'] },
          },
        ],
      },
      {
        label: 'Migrate from Public Preview to General Availability',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/migrate-fts-vs-preview-to-ga',
      },
      {
        label: 'Configuration and Maintenance',
        contentSite: 'mck',
        collapsible: true,
        items: [
          {
            label: 'Configure mongot',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/reference/fts-vs-settings',
          },
          {
            label: 'Configure Automated Embedding',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/configuration/automated-embedding',
          },
          {
            label: 'Configure Security: MongoDB to Search',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/configuration/secure-connection-mongodb-to-search',
          },
          {
            label: 'Configure Security: Search to MongoDB',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/configuration/secure-connection-search-to-mongodb',
          },
          {
            label: 'Expand MongoDB Search Index Storage',
            contentSite: 'mck',
            url: '/docs/kubernetes/:version/fts-vs/deployment/expand-search-storage',
          },
        ],
      },
      {
        label: 'Monitor Deployment',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/fts-vs/deployment/monitor',
      },
      {
        label: 'Known Limitations',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/fts-vs/limitations',
      },
      {
        label: 'Troubleshooting',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/fts-vs/troubleshoot',
      },
      {
        label: 'FAQs',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/fts-vs/faq',
      },
    ],
  },
  {
    label: 'Deploy on Multiple Kubernetes Clusters',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/multi-cluster',
    collapsible: true,
    items: [
      {
        label: 'Overview',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-overview',
      },
      {
        label: 'Services & Tools',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-services-tools',
      },
      {
        label: 'Prerequisites',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-prerequisites',
      },
      {
        label: 'Quick Start',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-quick-start',
      },
      {
        label: 'Deploy a Resource',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-deploy-replica-set',
      },
      {
        label: 'Deploy Without a Service Mesh',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-no-service-mesh-deploy-rs',
      },
      {
        label: 'Edit a Resource',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-edit-deployment',
      },
      {
        label: 'Secure Connections',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-secure-client-connections',
      },
      {
        label: 'Use LDAP',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-secure-ldap-auth',
      },
      {
        label: 'Use X.509',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-secure-x509',
      },
      {
        label: 'Use X.509 for Internal Authentication',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-secure-internal-auth',
      },
      {
        label: 'Use OIDC',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-secure-oidc-auth',
      },
      {
        label: 'Access Resources',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-connect',
      },
      {
        label: 'Connect from Outside Kubernetes',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/multi-cluster-connect-from-outside-k8s',
      },
      {
        label: 'Sharded Cluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-sharded-cluster',
      },
      {
        label: 'Sharded Cluster Without a Service Mesh',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/non-service-mesh-mcsc',
      },
      {
        label: 'Replica Sets Disaster Recovery',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-disaster-recovery',
      },
      {
        label: 'Sharded Cluster Disaster Recovery',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-sharded-cluster-disaster-recovery',
      },
      {
        label: 'Recover Available Cluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/recover-mcsc-yes-k8sop-cluster',
      },
      {
        label: 'Recover Failed Cluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/recover-mcsc-no-k8sop-cluster',
      },
      {
        label: 'Recover Lost Majority Replica Set',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/recover-mcsc-forced-reconfig',
      },
      {
        label: 'Plugin Reference',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/plugin-reference',
      },
      {
        label: 'Troubleshoot',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/multi-cluster-troubleshooting',
      },
    ],
  },
  {
    label: 'Security',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/security',
    collapsible: true,
    items: [
      {
        label: 'Verify Permissions',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/permissions',
      },
      {
        label: 'Verify Signatures',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/verify-signatures',
      },
      {
        label: 'Use Gatekeeper OPA',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/opa-gatekeeper',
      },
      {
        label: 'Configure Encryption',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/encryption',
      },
      {
        label: 'Configure Encryption at Rest',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/encryption-at-rest',
      },
      {
        label: 'Enable Authentication',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/authentication',
      },
      {
        label: 'Configure Secret Storage',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/secret-storage',
      },
      {
        label: 'Create Secrets in Vault',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/create-vault-secret',
      },
    ],
  },
  {
    label: 'Reference Architectures',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference-architectures',
    collapsible: true,
    items: [
      {
        label: 'How to Use a Reference Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference-architectures/how-to-use',
      },
      {
        label: 'Multi-Cluster Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/overview',
        versions: { excludes: ['v1.10', 'v1.11'] },
        collapsible: true,
        items: multiClusterArchItems,
      },
      {
        label: 'Multi-Cluster Architecture',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference-architectures/multi-cluster/multi-cluster',
        versions: { includes: ['v1.10', 'v1.11'] },
        collapsible: true,
        items: multiClusterArchItems,
      },
      {
        label: 'Multi-Cluster Architecture Without Service Mesh',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/overview',
        versions: { excludes: ['v1.10', 'v1.11'] },
        collapsible: true,
        items: multiClusterNoMeshArchItems,
      },
      {
        label: 'Multi-Cluster Architecture Without Service Mesh',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference-architectures/multi-cluster-no-mesh/multi-cluster-no-mesh',
        versions: { includes: ['v1.10', 'v1.11'] },
        collapsible: true,
        items: multiClusterNoMeshArchItems,
      },
    ],
  },
  {
    label: 'CRDs',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/crds',
    collapsible: true,
    items: [
      {
        label: 'MongoDBOpsManager',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-om-specification',
      },
      {
        label: 'MongoDBUser',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-mongodbuser-specification',
      },
      {
        label: 'MongoDBRole',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/mongodb-role-specification',
      },
      {
        label: 'MongoDB',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-specification',
      },
      {
        label: 'MongoDBMultiCluster',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-multi-cluster-specification',
      },
      {
        label: 'CRD Log Rotation Settings',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-crd-logging-specification',
      },
      {
        label: 'MongoDBSearch',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-search-specification',
      },
      {
        label: 'MongoDBCommunity',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-operator-community-specification',
      },
    ],
  },
  {
    label: 'Reference',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference',
    collapsible: true,
    items: [
      {
        label: 'Enterprise Installation Settings',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/operator-settings',
      },
      {
        label: 'Operator `kubectl` & `oc`',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/kubectl-operator-settings',
      },
      {
        label: 'Operator Helm',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/helm-operator-settings',
      },
      {
        label: 'Kubernetes Operator Telemetry',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/meko-telemetry',
      },
      {
        label: 'Exclusive Settings',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/k8s-op-exclusive-settings',
      },
      {
        label: 'Search & Vector Search Settings',
        contentSite: 'mck',
        url: 'https://www.mongodb.com/docs/kubernetes/current/reference/fts-vs-settings/',
      },
      {
        label: 'Third-Party Integrations',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/third-party-integrations',
      },
      {
        label: 'Third-Party Licenses',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/third-party-licenses',
      },
      {
        label: 'Modify Containers',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/tutorial/modify-resource-image',
      },
      {
        label: 'Host on GDC',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/gdc-hosted',
      },
      {
        label: 'Migration Resource Settings',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/migration-crd-settings',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
      {
        label: 'migrate-to-mck Plugin Command',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/kubectl-mongodb-migrate-to-mck',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
      {
        label: 'Migration Troubleshooting',
        contentSite: 'mck',
        url: '/docs/kubernetes/:version/reference/migration-troubleshooting',
        versions: { excludes: ['v1.9', 'v1.10', 'v1.11'] },
      },
    ],
  },
  {
    label: 'FAQ',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/faq',
  },
  {
    label: 'Release Notes',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/release-notes',
  },
  {
    label: 'Troubleshoot',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference/troubleshooting',
  },
  {
    label: 'Known Issues',
    contentSite: 'mck',
    url: '/docs/kubernetes/:version/reference/known-issues',
  },
  {
    label: 'Deploy MongoDB Community on Kubernetes',
    url: 'https://github.com/mongodb/mongodb-kubernetes/tree/master/docs/mongodbcommunity',
    isExternal: true,
  },
];

export default mckUpcoming;
