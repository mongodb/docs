import type { TocItem } from '../types';

const tocData: TocItem[] = [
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
];

export default tocData;
