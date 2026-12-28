import type { L1TocItem } from '../types';

export const toc: L1TocItem[] = [
  {
    label: 'Atlas Architecture Center',
    contentSite: 'atlas-architecture',
    url: '/docs/atlas/architecture/:version',
    items: [
      {
        label: 'Well-Architected Framework',
        contentSite: 'atlas-architecture',
        group: true,
        versionDropdown: true,
        items: [
          {
            label: 'Getting Started',
            contentSite: 'atlas-architecture',
            collapsible: true,
            url: '/docs/atlas/architecture/:version/getting-started',
            items: [
              {
                label: 'Landing Zone Design',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/landing-zone',
              },
              {
                label: 'Deployment Paradigms',
                contentSite: 'atlas-architecture',
                collapsible: true,
                url: '/docs/atlas/architecture/:version/deployment-paradigms',
                items: [
                  {
                    label: 'Single-Region',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/deployment-paradigms/single-region',
                  },
                  {
                    label: 'Multi-Region',
                    contentSite: 'atlas-architecture',
                    collapsible: true,
                    url: '/docs/atlas/architecture/:version/deployment-paradigms/multi-region',
                    items: [
                      {
                        label: 'Global Data',
                        contentSite: 'atlas-architecture',
                        url: '/docs/atlas/architecture/:version/deployment-paradigms/global-data',
                      },
                    ],
                  },
                  {
                    label: 'Multi-Cloud',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/deployment-paradigms/multi-cloud',
                  },
                  {
                    label: 'Hybrid',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/deployment-paradigms/hybrid',
                  },
                  {
                    label: 'Reference Architectures',
                    contentSite: 'atlas-architecture',
                    collapsible: true,
                    items: [
                      {
                        label: 'AI Agent Context Layer for Insurance',
                        contentSite: 'atlas-architecture',
                        url: '/docs/atlas/architecture/:version/deployment-paradigms/reference-architectures/insurance-context-layer',
                      },
                      {
                        label: 'Operational Data Layer',
                        contentSite: 'atlas-architecture',
                        url: '/docs/atlas/architecture/:version/deployment-paradigms/reference-architectures/data-layer',
                      },
                      {
                        label: 'Fraud Detection',
                        contentSite: 'atlas-architecture',
                        url: '/docs/atlas/architecture/:version/deployment-paradigms/reference-architectures/fraud-detect',
                      },
                      {
                        label: 'Durable AI Workflows',
                        contentSite: 'atlas-architecture',
                        url: '/docs/atlas/architecture/:version/deployment-paradigms/reference-architectures/durable-ai-workflows',
                      },
                    ],
                  },
                ],
              },
              {
                label: 'Orgs, Projects, and Clusters',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/hierarchy',
              },
              {
                label: 'Migration',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/migration',
              },
              {
                label: 'Operational Readiness Checklist',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/operational-readiness-checklist',
              },
            ],
          },
          {
            label: 'Operational Efficiency',
            contentSite: 'atlas-architecture',
            collapsible: true,
            url: '/docs/atlas/architecture/:version/operational-efficiency',
            items: [
              {
                label: 'Automation',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/automation',
              },
              {
                label: 'Monitoring and Alerts',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/monitoring-alerts',
              },
              {
                label: 'Development and Testing',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/dev-test',
              },
            ],
          },
          {
            label: 'Security',
            contentSite: 'atlas-architecture',
            collapsible: true,
            url: '/docs/atlas/architecture/:version/security',
            items: [
              {
                label: 'Network Security',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/network-security',
              },
              {
                label: 'Authorization and Authentication ',
                contentSite: 'atlas-architecture',
                collapsible: true,
                url: '/docs/atlas/architecture/:version/auth',
                items: [
                  {
                    label: 'Authentication',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/auth/authentication',
                  },
                  {
                    label: 'Authorization',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/auth/authorization',
                  },
                  {
                    label: 'Auth Examples',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/auth/auth-examples',
                  },
                ],
              },
              {
                label: 'Data Encryption',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/data-encryption',
              },
              {
                label: 'Compliance ',
                contentSite: 'atlas-architecture',
                collapsible: true,
                url: '/docs/atlas/architecture/:version/compliance',
                items: [
                  {
                    label: 'DORA',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/compliance/dora',
                  },
                  {
                    label: 'GDPR',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/compliance/gdpr',
                  },
                  {
                    label: 'HIPAA',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/compliance/hipaa',
                  },
                  {
                    label: 'PCI DSS',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/compliance/pcidss',
                  },
                  {
                    label: 'SOC 2 Type II',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/compliance/soc2',
                  },
                ],
              },
              {
                label: 'Auditing and Logging ',
                contentSite: 'atlas-architecture',
                collapsible: true,
                url: '/docs/atlas/architecture/:version/auditing-logging',
                items: [
                  {
                    label: 'Auditing',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/auditing',
                  },
                  {
                    label: 'Logging',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/logging',
                  },
                ],
              },
            ],
          },
          {
            label: 'Reliability',
            contentSite: 'atlas-architecture',
            collapsible: true,
            url: '/docs/atlas/architecture/:version/reliability',
            items: [
              {
                label: 'High Availability',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/high-availability',
              },
              {
                label: 'Disaster Recovery',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/disaster-recovery',
              },
              {
                label: 'Business Continuity Planning',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/business-continuity-planning',
              },
            ],
          },
          {
            label: 'Performance',
            contentSite: 'atlas-architecture',
            collapsible: true,
            url: '/docs/atlas/architecture/:version/performance',
            items: [
              {
                label: 'Scalability',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/scalability',
              },
              {
                label: 'Latency Reduction',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/latency-strategies',
              },
            ],
          },
          {
            label: 'Cost Optimization',
            contentSite: 'atlas-architecture',
            collapsible: true,
            url: '/docs/atlas/architecture/:version/cost-optimization',
            items: [
              {
                label: 'Cost-Saving Configurations',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/cost-saving-config',
              },
              {
                label: 'Billing Data',
                contentSite: 'atlas-architecture',
                url: '/docs/atlas/architecture/:version/billing-data',
              },
            ],
          },
          {
            label: 'Release Notes',
            contentSite: 'atlas-architecture',
            url: '/docs/atlas/architecture/:version/release-notes',
          },
        ],
      },
      {
        label: 'Solutions Library',
        contentSite: 'atlas-architecture',
        group: true,
        items: [
          {
            label: 'Overview',
            contentSite: 'atlas-architecture',
            url: '/docs/atlas/architecture/:version/solutions-library',
          },
          {
            label: 'Financial Services',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'Capital Markets',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic AI-Powered Investment Portfolio',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/fin-services-agentic-portfolio',
                  },
                ],
              },
              {
                label: 'Core Banking',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AI-Driven Interactive Banking',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/ai-driven-interactive-banking',
                  },
                  {
                    label: 'Core Banking Modernization',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/core-banking-modernization',
                  },
                ],
              },
              {
                label: 'Financial Crime',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AML Network Analysis',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/aml-network-analysis',
                  },
                  {
                    label: 'Financial Crime Mitigation',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/fincrime-mitigation',
                  },
                ],
              },
              {
                label: 'Lending',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic Lending with MongoDB',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-lending',
                  },
                  {
                    label: 'Assess Business Loan Risks',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/loan-risk-gen-ai',
                  },
                  {
                    label: 'Credit Card Application',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/credit-card-gen-ai',
                  },
                ],
              },
              {
                label: 'Open Banking',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Open Finance Data Store',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/open-finance-data-store',
                  },
                  {
                    label: 'Open Banking: Secure Data Sharing',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/open-banking',
                  },
                ],
              },
              {
                label: 'Payments',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic AI-Powered Payments Orchestration',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-powered-payments',
                  },
                  {
                    label: 'Document Intelligence with Agentic AI',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/document-intelligence',
                  },
                  {
                    label: 'Payments Modernization Accelerator',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/payments-solution',
                  },
                ],
              },
            ],
          },
          {
            label: 'Healthcare',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'AI & Gen AI',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AI-Powered Healthcare',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/healthcare-asset-ai-healthcare',
                  },
                  {
                    label: 'Medical Report Generator',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/medical-report-generator',
                  },
                ],
              },
              {
                label: 'Interoperability',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Clinical Decision Support',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/clinical-decision-support',
                  },
                  {
                    label: 'Hybrid FHIR ODL',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/fhir-data-layer',
                  },
                  {
                    label: 'openEHR Persistance Layer',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/openEHR-persistance-layer',
                  },
                  {
                    label: 'SNOMED CT on MongoDB Atlas',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/healthcare-snomed-ct',
                  },
                ],
              },
            ],
          },
          {
            label: 'Insurance',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'App-Driven Analytics',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AI-Powered Call Center Intelligence',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/insurance-asset-call-centers',
                  },
                  {
                    label: 'Automating Digital Underwriting',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/digital-underwriting',
                  },
                ],
              },
              {
                label: 'Fraud Detection',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic Fraud Detection for Insurance Claims',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-fraud-detection',
                  },
                ],
              },
              {
                label: 'Gen AI',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic Care Coordination',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-care-coordination',
                  },
                  {
                    label: 'Agentic Claims Processing',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/insurance-agentic-claims',
                  },
                  {
                    label: 'Agentic Control Center',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-control-center',
                  },
                  {
                    label: 'AI-Enhanced Claim Adjustment',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/insurance-image-search',
                  },
                  {
                    label: 'AI Insurance Underwriter',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/insurance-underwriter',
                  },
                  {
                    label: 'Build a PDF Search Application',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/pdf-search',
                  },
                  {
                    label: 'Claim Management for RAG',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/claim-management',
                  },
                ],
              },
            ],
          },
          {
            label: 'Manufacturing & Motion',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'Aviation Operations',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic Voice Assistant for Airport Operations',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-airport-operations',
                  },
                  {
                    label: 'Elevate Flight Operations with Real-Time Analytics',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/flight-management',
                  },
                  {
                    label: 'Real-Time IoT Analytics',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/manufacturing-asset-rocket-launch',
                  },
                ],
              },
              {
                label: 'Connected Vehicles',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic AI-Powered Fleet Incident Advisor',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/manufacturing-asset-fleet-management',
                  },
                  {
                    label: 'Agentic Fleet Management',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-fleet-management',
                  },
                  {
                    label: 'Automotive Diagnostics',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/auto-diagnostics',
                  },
                  {
                    label: 'Build an Automotive Diagnostics App',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/car-manual-explorer',
                  },
                  {
                    label: 'Connected EV Charging Data Platform',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/connected-ev-charging',
                  },
                  {
                    label: 'Context-Aware RAG for Technical Docs',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/rag-technical-documents',
                  },
                  {
                    label: 'Multimodal Event Explorer',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/manufacturing-event-explorer',
                  },
                  {
                    label: 'Search for Regulatory and Standards Content',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/search-automotive-regulatory-content',
                  },
                  {
                    label: 'Transform the Driver Experience',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/manufacturing-asset-car-assistant',
                  },
                ],
              },
              {
                label: 'Energy Management',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Power Smart Meter Analysis',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/smart-meter',
                  },
                  {
                    label: 'Real-Time Audio Diagnostics',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/audio-based-AI-diagnostics',
                  },
                  {
                    label: 'Smart Grid Management',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/smart-grid-management',
                  },
                ],
              },
              {
                label: 'Intelligent Logistics',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AI-Driven Inventory Classification',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/inventory-optimization',
                  },
                  {
                    label: 'AI Powered Track and Trace',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/ai-track-trace',
                  },
                  {
                    label: 'Event-Driven Inventory Management System',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/manufacturing-event-driven-inventory',
                  },
                  {
                    label: 'Multi-Agent Supply Chain Disruption Management',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/supply-chain-disruption-management',
                  },
                ],
              },
              {
                label: 'Smart Factory',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic Yield Analytics with MongoDB',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-yield-analytics',
                  },
                  {
                    label: 'Build an IoT Data Hub',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/iot-datahub-smart-manufacturing',
                  },
                  {
                    label: 'Intelligence Context Layer for Industrial AI',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/context-layer-for-industrial-ai',
                  },
                  {
                    label: 'Multi-Agent Predictive Maintenance',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/multi-agent-predictive-maintenance',
                  },
                  {
                    label: 'Predictive Maintenance Excellence',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/predictive-maintenance',
                  },
                  {
                    label: 'Unified Namespace Data Integrity',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/manufacturing-asset-unified-namespace',
                  },
                ],
              },
            ],
          },
          {
            label: 'Media',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'App-Driven Analytics',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Streamline Global Gaming Management',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/streamline-gaming-management',
                  },
                ],
              },
              {
                label: 'Gen AI',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AI-Driven Media Personalization',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/media-personalization',
                  },
                  {
                    label: 'Media Personalization with User Clickstream Data',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/stream-media-personalization',
                  },
                  {
                    label: 'Editorial Workflows with Gen AI',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/streamline-editorial-workflows',
                  },
                  {
                    label: 'Gen AI-Powered Video Summarization',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/ai-powered-video-summarization',
                  },
                  {
                    label: 'Semantic Video Search',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/semantic-video-search',
                  },
                  {
                    label: 'Text-to-Audio News Conversion',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/text-to-audio-conversion',
                  },
                ],
              },
            ],
          },
          {
            label: 'Mobile and Edge',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'Disconnected Environments',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Edge AI Copilot for Connected Vehicles',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/edge-ai-copilot',
                  },
                  {
                    label: 'Offline-First Wallet',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/offline-first-wallet',
                  },
                  {
                    label: 'Retail Shelf Inventory Intelligence',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-shelf-inventory',
                  },
                  {
                    label: 'Tactical Mission Data Sync for ATAK',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/tactical-mission-data-sync',
                  },
                ],
              },
            ],
          },
          {
            label: 'Retail',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'Agentic Commerce',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Mandate Ledger for Agentic Commerce',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-agentic-commerce',
                  },
                  {
                    label: 'Memory Data Layer For Multi Agent Retail Advisor',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-multi-agent-advisor',
                  },
                ],
              },
              {
                label: 'In-Store and Omnichannel',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Amplify Brands in Real Time for Retail Growth',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/brand-amplification',
                  },
                  {
                    label: 'Building an Inventory Management System',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-asset-event-driven-inventory',
                  },
                  {
                    label: 'Building an Omnichannel Ordering System',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-asset-omnichannel-ordering',
                  },
                  {
                    label: 'Digital Receipts',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/real-time-insights-from-receipts',
                  },
                  {
                    label: 'RFID Product Tracking',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-asset-rfid-retail',
                  },
                  {
                    label: 'Unified Commerce',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/unified-commerce',
                  },
                ],
              },
              {
                label: 'AI and Gen AI',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Advanced Search with Enterprise Server',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/search-enterprise-server',
                  },
                  {
                    label: 'Agentic Supplier Management',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-supply-chain',
                  },
                  {
                    label: 'Automate Product Descriptions',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-asset-product-description',
                  },
                  {
                    label: 'Launching an Agentic RAG Chatbot',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-asset-rag-chatbot',
                  },
                ],
              },
              {
                label: 'Personalization',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'AI-Driven Real-Time Pricing',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/ai-driven-real-time-pricing',
                  },
                  {
                    label: 'AI Product Search',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-ai-product-search',
                  },
                  {
                    label: 'As-You-Type Suggestions',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-as-you-type-suggestions',
                  },
                  {
                    label: 'Instant Loyalty Rewards for Retail',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/retail-instant-loyalty',
                  },
                  {
                    label: 'Real-Time Customer Retention',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/customer-retention',
                  },
                ],
              },
            ],
          },
          {
            label: 'Security',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'Compliance and Regulatory Frameworks',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'PCI DSS',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/pci-dss-compliance',
                  },
                ],
              },
            ],
          },
          {
            label: 'Telecommunications',
            contentSite: 'atlas-architecture',
            collapsible: true,
            items: [
              {
                label: 'Gen AI',
                contentSite: 'atlas-architecture',
                collapsible: true,
                items: [
                  {
                    label: 'Agentic Network Automation',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/agentic-network-automation',
                  },
                  {
                    label: 'AI-Powered Chatbot for Network Management',
                    contentSite: 'atlas-architecture',
                    url: '/docs/atlas/architecture/:version/solutions-library/telecom-asset-telco-ops',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        label: 'Partner Showcase',
        contentSite: 'atlas-architecture',
        group: true,
        items: [
          {
            label: 'IntellectAI Purple Fabric',
            contentSite: 'atlas-architecture',
            url: '/docs/atlas/architecture/:version/partner-showcase/intellectai-purple-fabric',
          },
          {
            label: 'Hasura',
            contentSite: 'atlas-architecture',
            url: '/docs/atlas/architecture/:version/partner-showcase/hasura-fintech-services',
          },
          {
            label: 'Fireworks AI',
            contentSite: 'atlas-architecture',
            url: '/docs/atlas/architecture/:version/partner-showcase/fin-services-fireworks-rag',
          },
          {
            label: 'Xlrt',
            contentSite: 'atlas-architecture',
            url: '/docs/atlas/architecture/:version/partner-showcase/xlrt',
          },
        ],
      },
    ],
  },
];
