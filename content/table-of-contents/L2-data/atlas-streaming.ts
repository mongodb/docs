import type { TocItem } from '../types';

const tocData: TocItem[] = [
  {
    label: 'Atlas Stream Processing',
    contentSite: 'cloud-docs',
    url: '/docs/atlas/atlas-stream-processing',
    collapsible: true,
    items: [
      {
        label: 'Guides',
        contentSite: 'cloud-docs',
        collapsible: true,
        items: [
          {
            label: 'Get Started',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/quickstart',
          },
          {
            label: 'Operations Guide',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/ops-guide',
          },
          {
            label: 'Tier Sizing Guide',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/tier-guide',
          },
          {
            label: 'Configure Multi-Collection Initial Sync',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/multi-collection-initial-sync',
          },
          {
            label: 'Call an LLM from a Stream Processing Pipeline',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/call-llm-from-pipeline',
          },
        ],
      },
      {
        label: 'Architecture',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/architecture',
      },
      {
        label: 'Vertical Autoscaling',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/autoscaling',
      },
      {
        label: 'Stream Processor Windows',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/windows',
      },
      {
        label: 'Streaming Materialized Views',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/streaming-materialized-views',
        collapsible: true,
        items: [
          {
            label: 'Create Streaming Materialized Views',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/create-streaming-materialized-views',
          },
          {
            label: 'Manage Streaming Materialized Views',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/manage-streaming-materialized-views',
          },
          {
            label: 'Build a Streaming Materialized View Manually',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/manual-streaming-materialized-views',
          },
        ],
      },
      {
        label: 'Manage Stream Processing',
        contentSite: 'cloud-docs',
        collapsible: true,
        items: [
          {
            label: 'Manage Stream Processing Workspaces',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/manage-processing-instance',
          },
          {
            label: 'Manage Connections',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/manage-connection-registry',
            collapsible: true,
            items: [
              {
                label: 'Add Public Connections',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/add-sp-connection',
              },
              {
                label: 'Set Up Data Catalogs for $iceberg',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-iceberg-catalogs',
              },
              {
                label: 'Advanced Networking',
                contentSite: 'cloud-docs',
                collapsible: true,
                url: '/docs/atlas/atlas-stream-processing/advanced-networking',
                items: [
                  {
                    label: 'Manage Workspace Private Endpoints',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/manage-workspace-private-endpoint',
                  },
                  {
                    label: 'Kafka Private Link',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/kafka-private-connection',
                  },
                  {
                    label: 'S3 Private Link',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/s3-private-connection',
                  },
                  {
                    label: 'Kinesis Private Link',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/kinesis-private-connection',
                  },
                  {
                    label: 'AWS Lambda Private Link',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/aws-lambda-private-connection',
                  },
                  {
                    label: 'Google Pub/Sub Private Service Connect',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/gcp-pubsub-private-connection',
                  },
                  {
                    label: 'Azure Blob Storage Private Link',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/azure-blob-private-connection',
                  },
                  {
                    label: 'Manage VPC Peering Connections',
                    contentSite: 'cloud-docs',
                    url: '/docs/atlas/atlas-stream-processing/manage-vpc-peering-connections',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        label: 'Develop Stream Processors',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/manage-stream-processor',
      },
      {
        label: 'Aggregation Pipelines',
        contentSite: 'cloud-docs',
        collapsible: true,
        items: [
          {
            label: 'Aggregation Operators',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/stream-aggregation-operators',
            collapsible: true,
            items: [
              {
                label: '$convert',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-convert',
              },
              {
                label: '$currentDate',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-currentdate',
              },
              {
                label: '$meta',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-meta',
              },
              {
                label: '$createUUID',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-createuuid',
              },
              {
                label: '$function',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-function',
              },
            ],
          },
          {
            label: 'Aggregation Stages',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/stream-aggregation-stages',
            collapsible: true,
            items: [
              {
                label: '$source',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-source',
              },
              {
                label: '$validate',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-validate',
              },
              {
                label: '$https',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-https',
              },
              {
                label: '$lookup',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-lookup',
              },
              {
                label: '$cachedLookup',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-cachedlookup',
              },
              {
                label: '$hoppingWindow',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-hopping',
              },
              {
                label: '$tumblingWindow',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-tumbling',
              },
              {
                label: '$sessionWindow',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-session',
              },
              {
                label: '$setStreamMeta',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-setStreamMeta',
              },
              {
                label: '$throttle',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-throttle',
              },
              {
                label: '$emit',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-emit',
              },
              {
                label: '$merge',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-merge',
              },
              {
                label: '$externalFunction',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-externalFunction',
              },
              {
                label: '$iceberg',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-iceberg',
              },
              {
                label: '$vectorSearch',
                contentSite: 'cloud-docs',
                url: '/docs/atlas/atlas-stream-processing/sp-agg-vectorSearch',
              },
            ],
          },
        ],
      },
      {
        label: 'Security',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/security',
        collapsible: true,
        items: [
          {
            label: 'Stream Processing Privilege Actions',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-stream-processing/privilege-actions',
          },
        ],
      },
      {
        label: 'Monitoring',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/monitoring',
      },
      {
        label: 'Limitations',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-stream-processing/limitations',
      },
      {
        label: 'Changelog',
        isExternal: true,
        url: 'https://www.mongodb.com/docs/atlas/atlas-stream-processing/changelog/',
      },
    ],
  },
  {
    label: 'Atlas Triggers',
    contentSite: 'cloud-docs',
    url: '/docs/atlas/atlas-ui/triggers',
    collapsible: true,
    items: [
      {
        label: 'Database Triggers',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/database-triggers',
        collapsible: true,
        items: [
          {
            label: 'Tutorial: Call a Third-Party API from a Trigger',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/call-third-party-api-tutorial',
          },
        ],
      },
      {
        label: 'Scheduled Triggers',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/scheduled-triggers',
        collapsible: true,
        items: [
          {
            label: 'Tutorial: Automate Cluster Configurations',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/scheduled-triggers-tutorial',
          },
          {
            label: 'Tutorial: Continuously Copy Data from MongoDB to AWS S3',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/copy-data-to-s3-tutorial',
          },
        ],
      },
      {
        label: 'Disable a Trigger',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/disable',
      },
      {
        label: 'Send Trigger Events to AWS EventBridge',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/aws-eventbridge',
      },
      {
        label: 'Functions',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/functions',
        collapsible: true,
        items: [
          {
            label: 'Context',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/context',
          },
          {
            label: 'Global Modules',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/globals',
          },
          {
            label: 'External Dependencies',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/dependencies',
          },
          {
            label: 'Handle Errors',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/handle-errors',
          },
          {
            label: 'JavaScript Support',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/javascript-support',
          },
          {
            label: 'Read',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/read',
          },
          {
            label: 'Write',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/write',
          },
          {
            label: 'Aggregate',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/aggregate',
          },
          {
            label: 'Define and Manage Secrets',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/secrets',
          },
          {
            label: 'MongoDB API Reference',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/api',
          },
          {
            label: 'Define and Access Values',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/values',
          },
          {
            label: 'Security',
            contentSite: 'cloud-docs',
            url: '/docs/atlas/atlas-ui/triggers/functions/security',
          },
        ],
      },
      {
        label: 'Logs',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/logs',
      },
      {
        label: 'Forward Logs',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/forward-logs',
      },
      {
        label: 'Limitations',
        contentSite: 'cloud-docs',
        url: '/docs/atlas/atlas-ui/triggers/limitations',
      },
      {
        label: 'Triggers Code Examples',
        isExternal: true,
        url: 'https://github.com/mongodb/atlas-app-services-examples/tree/main/triggers-examples',
      },
    ],
  },
];

export default tocData;
