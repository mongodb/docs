.. _atlas_2026_12:

December 2026
-------------

- General Availability: Introduces the
  :ref:`MongoDB integration for MLflow <mlflow-get-started>`, which
  lets you store your MLflow experiments, runs, traces, model registry
  data, and prompts in MongoDB instead of SQL databases.

- {+atlas-infinite-full+}: Adds a 99.995% uptime SLA and standard MongoDB
  support during Public Preview. The SLA applies to clusters that meet
  its eligibility requirements. To learn more, see
  :ref:`atlas-infinite-public-preview` and the
  `MongoDB Atlas Service Level Agreement
  <https://www.mongodb.com/legal/sla/cloud/atlas-database/>`__.

- Increases the default limit of database users per project from 100
  to 500. To learn more, see :ref:`atlas-limits`.

.. _atlas_2026_11:

November 2026
-------------

- Public Preview: Adds |fts| and {+avs+} support to
  {+atlas-infinite-full+} clusters. {+service+} adds Search Nodes
  automatically when the co-located |fts| and {+avs+} indexes exceed
  8 GB, and you can remove them only after you drop all search
  indexes. To learn more, see
  :ref:`atlas-infinite-workload-isolation`.

- Adds the ``Encryption at Rest configuration update stalled`` alert,
  which notifies you when an encryption at rest configuration change
  remains pending beyond a configurable threshold. To learn more, see
  :ref:`Encryption at Rest Alerts <alert-conditions-encryption-at-rest>`.

- Lets you switch customer-managed key providers or encryption keys
  through the {+atlas-ui+} or {+atlas-admin-api+} while keeping
  :ref:`Encryption at Rest <security-kms-encryption>` enabled.

- Updates the shard-count threshold for
  :ref:`{+Managed-Configs+} <config-server-management>` from five to
  10. |service| now uses an embedded config server for sharded
  {+clusters+} with up to 10 shards and transitions to a dedicated
  config server when the shard count exceeds 10.

- Adds support for
  :ref:`config server type transitions
  <transition-to-dedicated-config-servers>` in sharded {+clusters+}
  with unsharded time series collections on MongoDB 8.0.10 or later.

- Adds :ref:`Sharding Recommendations <sharding-advisor>` to
  |sharding-insights|, which provide guidance on when to shard a
  cluster and how to optimize your shard key.

- Adds support for integrating MongoDB with
  :ref:`Google ADK <google-adk>`, which provides MongoDB-backed
  search tools, persistent sessions, and long-term memory for
  Python agents.

- Introduces the :ref:`Vercel AI SDK <vercel-ai>` integration for
  TypeScript, which adds persistent memory to the AI agents and
  conversational applications you build, stored in MongoDB.

- Improves common password detection for new {+service+} passwords.
  Passwords that contain product-related terms, such as
  ``mongopassword``, are now rejected. See
  :ref:`password requirements <atlas-faq-access>`.

- Introduces the
  :ref:`Strands Harness SDK Integration <strands>`, which gives AI
  agents persistent memory and session continuity. The integration
  stores agent sessions in MongoDB and uses {+avs+} to recall past
  interactions, so agents can resume complex tasks without losing
  context.

- Adds support for
  :ref:`multi-cloud <deploy-across-multiple-cloud-providers>`
  {+gen-2-clusters+} that span |aws| and {+gcp+}, giving you better
  price-performance and higher availability.

- Adds support for :ref:`adaptive capacity
  <google-gcp-adaptive-capacity>` for both Gen1 and Gen2 clusters in
  {+gcp+}. When the preferred instance type is temporarily out of
  capacity, {+service+} attempts to provision an alternative instance
  type when capacity is available, or to move your existing cluster to
  one, to help keep your clusters available.

- General Availability: Introduces configurable
  :ref:`private endpoint connection strings
  <private-endpoint-connection-strings-resource>` for |service|
  {+clusters+}. After you opt in your project, you can use multiple
  private endpoints across regions, helping your applications stay
  reachable through regional changes and failover.

.. _atlas_2026_10:

October 2026
------------

- Adds user settings to the {+atlas-ui+} :guilabel:`Data Explorer`.
  You can now configure the time zone for date display, read-only
  mode, the default ``maxTimeMS`` for queries, and the display format
  for legacy UUID values. Your settings persist across all of your
  Data Explorer sessions. To learn more, see
  :ref:`data-explorer-settings`.

- Adds invited federated users directly to your organization as
  active members when you use SAML federation and their email
  domain matches a verified domain in your identity provider
  configuration, so they no longer need to accept an invitation.
  To learn more, see :ref:`inviting-federated-users`.

- Adds the :ref:`MongoDB session store adapter <claude-agent-sdk>`
  for the Claude Agent SDK, which persists agent session
  transcripts in MongoDB and lets you resume sessions across
  processes and hosts.

- Adds support for {+oauth-2+} authentication when you export
  metrics to :ref:`OpenTelemetry <otel-integration>`, so you can
  use short-lived credentials instead of long-lived static
  headers.

.. _atlas_2026_09:

September 2026
--------------

- Public Preview: Releases {+atlas-infinite-full+}, an |service|
  database edition that separates compute from storage into
  independent layers. To learn more, see
  :ref:`atlas-infinite-edition`.

- General Availability: Adds
  :ref:`Intelligent Workload Management <intelligent-workload-management>`,
  which protects cluster availability during overload by queuing
  operations, prioritizing critical work, and shedding excess
  operations as a last resort. To adjust the protections that apply
  to your cluster, see :ref:`configure-iwm`.

- General Availability: Adds support for connecting
  `Atlas SQL <https://www.mongodb.com/docs/sql-interface/>`__
  directly to a {+Dedicated-cluster+}, so you can use the SQL
  interface without configuring {+adf+}.

- Adds support for streaming :ref:`Activity Feed events
  <export-events>` to external tools. You can export events from
  the Project Activity Feed to |aws| |s3|, {+az-bs+}, Datadog,
  {+gcs+}, Splunk, or any OpenTelemetry-compatible destination, and
  events from the Organization Activity Feed to
  OpenTelemetry-compatible destinations.

- Adds support for write operations in
  :ref:`Query Shape Insights <query-shape-insights>`, which
  previously covered only ``find`` and ``aggregate`` commands. You
  can now diagnose the performance of ``update``, ``insert``, and
  ``delete`` commands.

- Improves throughput for operations that require an optimized
  initial sync on {+aws+}, such as adding or replacing nodes, adding
  regions, and creating or rebuilding shards. To learn more, see
  :ref:`disk-pre-warming`.

- General Availability: Adds Gen2 support for ``M30+``
  {+Dedicated-clusters+} on {+gcp+}, allowing you to scale
  disk storage capacity and storage performance (|iops| and
  throughput) independently for improved cost optimization. To learn
  more, see :ref:`gen2-clusters`.

- Allows you to sign in to |service| from |compass| and approve
  delegated access, so the
  :ref:`intelligent assistant <compass-ai-assistant>` can use your
  existing |service| permissions to inspect |service| metadata and
  provide targeted troubleshooting when a |compass| connection fails.

- Adds a :ref:`Shell Syntax Mode <atlas-ui-insert-documents>` for
  inserting and editing documents in the {+atlas-ui+} and |compass|,
  so you can use consistent MongoDB shell syntax with unquoted field
  names and type constructors such as ``ObjectId()`` and
  ``ISODate()`` instead of switching between shell and EJSON syntax.

- Removes the option to enable the BI Connector for new and existing
  {+clusters+} ahead of its end of life. To query your data with
  SQL, use
  `Atlas SQL <https://www.mongodb.com/docs/sql-interface/>`__
  instead.

- Publishes the :ref:`end-of-life plan <pble-eol>` for
  :ref:`Push-Based Log Export <mongodb-logs-push>`, which reaches
  end of life on February 4, 2027 and stops accepting new
  configurations on October 30, 2026. To migrate to external log
  sinks, see :ref:`export-logs-external-sinks`.

- Improves the metrics experience in the {+atlas-ui+} with a uniform
  interface and consistent controls for metrics charts across all
  dedicated {+cluster+} architectures, so you can correlate metrics
  with events and alerts when you monitor your deployment. To learn
  more, see :ref:`cluster metrics <review-all-cluster-metrics>`.

- General Availability: Adds support for Voyage AI embedding and
  reranking inference in the Europe Geography, so you can keep
  inference traffic within the EU for data residency. To learn more,
  see `Voyage AI Geographies
  <https://www.mongodb.com/docs/voyageai/geographies/>`__.

- Enables you to use :ref:`LDAP authorization <security-ldaps>`
  alongside other external authentication mechanisms, including
  |aws| IAM, X.509, and OIDC, so you can combine authentication
  mechanisms in a single deployment.

.. _atlas_2026_08:

August 2026
-----------

- General Availability: Adds a
  :ref:`FOCUS Cost and Usage Report <focus-report-overview>` that
  presents your billing cost and usage data in the industry-standard
  FinOps Open Cost and Usage Specification (FOCUS) 1.3 format, so you
  can reconcile and integrate your billing data with FinOps and
  cross-vendor cost-management tools.

- Allows you to manage indexes in
  :ref:`Data Explorer <atlas-ui-indexes>` when you have the
  :ref:`Project Index Manager role <project-roles>` combined with the
  Project Data Access Read Only or Project Data Access Read/Write
  role, so you can grant granular access to index controls without
  granting access to data.

- Updates the default number of
  :ref:`cross-region network permissions <faq-cross-region>` for new
  projects from 40 to 100. Existing projects are unchanged.

- Adds alerts that notify you when your cluster is impacted by
  :ref:`connection rate limits <connection-rate-limits>`, so you can
  identify when your clients are offering more new connections than
  your cluster can process and act before connections are dropped.

.. _atlas_2026_07:

July 2026
---------

- Reverts the {+atlas-ui+} read preference back to reading from the
  primary unless the primary is unavailable. This restores the behavior
  that was in place before March 2026.

- Improves Atlas resiliency during cloud provider regional
  outages. When you start a scaling or region-change operation
  that requires tearing down resources in an unhealthy region,
  Atlas now bypasses that teardown safely instead of stalling, so
  your operation completes without manual intervention. To learn
  more, see :ref:`reconfigure-rs-during-regional-outage`.

- Extends :ref:`data validation <data-validation>` coverage to
  clusters that use |cmk|. Atlas runs data validation
  automatically as a background job to detect silent data
  corruption, so this requires no action from you.

- General Availability: Adds support for additional payment
  methods in :ref:`Atlas billing <atlas-billing>`, including
  Link, ACH, SEPA Direct Debit, Google Pay, and Revolut, in
  addition to existing credit card and PayPal options.

- General Availability: Adds support for {+Db-Coll-Restore+},
  allowing you to restore an individual database or collection
  directly into a live cluster through the {+atlas-ui+} or the
  :ref:`Atlas Administration API <restore-from-db-coll>`. This
  gives you fine-grained control over recovery workflows, so you
  can fix isolated data issues without affecting the rest of your
  application.

- Improves performance of the
  :ref:`Projects page <manage-projects>` by adding pagination,
  helping you load and navigate large lists of projects more
  quickly.

- Adds support for setting an operations contact for your Atlas
  organization, similar to existing security and billing
  contacts. This contact, which does not need to be an Atlas
  user, receives operational notifications from MongoDB.

- Adds support for downloading {+cloud-backup+} snapshots through
  a private endpoint for |gcp|, matching existing {+aws+} and
  |azure| support. This enhances security by keeping backup
  download traffic off the public internet.

- Adds automatic scaling of the maximum oplog size on dedicated
  {+clusters+} that use EBS (non-NVMe) storage. When you change
  the storage size, Atlas now resizes the oplog to match the new
  disk size, even if you never set a custom oplog size. To learn
  more, see :ref:`oplog-size-behavior`.

.. _atlas_2026_06:

June 2026
---------

- Adds cross-region support for {+aws-pl+} when you
  :ref:`export backup snapshots to Amazon S3 <cloud-provider-snapshot-export>`,
  so you can distribute snapshots to |s3| buckets in other
  |aws| regions while keeping all export
  traffic on private endpoints and private |ipaddr|\s.

- Adds cost-effective
  :ref:`Extended Standard IOPS <extended-iops-gen2>` for {+aws+}
  Gen2 {+Dedicated-clusters+}. You can provision |iops| above the
  baseline your disk storage already includes, without moving to
  a higher-cost |iops| option.

- Updates the storage capacity display for {+gen-2-clusters+}
  with local :ref:`NVMe SSDs <nvme-storage>` to use GiB instead
  of GB, matching the unit that other cluster tiers already use.
  Existing AWS Gen1 clusters continue to display storage in GB.

.. _atlas_2026_05:

May 2026
--------

- Adds support for {+aws-pl+} cross-region connectivity. You can now
  :ref:`configure which regions can connect to your private endpoint service <manage-accepted-endpoint-regions>`.
  Applications in different {+aws+} regions can now
  connect to your {+service+} clusters through private endpoints.

- Improves the performance of {+data-explorer+} connection experience.

- Adds support for retrieving expired and rejected
  organization and project invitations through the |api|.

- General Availability: Stores source fields in the
  :ref:`Atlas Vector Search <fts-vectorSearch-ref>` index to reduce query
  latency, which eliminates unnecessary document fetches during query execution.

- Public Preview: Adds ``$similarityCosine``,
  ``$similarityDotProduct``, and ``$similarityEuclidean``
  aggregation expressions that compute exact vector
  similarity between two vectors within an aggregation
  pipeline, without requiring a vector search index.

- Public Preview: Extends the ``$similarityCosine``,
  ``$similarityDotProduct``, and ``$similarityEuclidean``
  aggregation expressions to accept BinData vectors directly,
  improving performance by eliminating array conversion.

- Adds a :expression:`$meta` keyword ``searchRootDocumentId`` field when you
  use the :ref:`Atlas Search <atlas-search>` ``returnScope`` operator for
  searching nested data.

- Public Preview: Enables automated text embedding in
  :ref:`Atlas Vector Search <fts-vectorSearch-ref>` using
  Voyage AI models, which eliminates the need for a separate
  embedding pipeline when performing semantic search on
  text data.

- General Availability: Improves |hnsw| index correctness
  in :ref:`Atlas Vector Search <fts-vectorSearch-ref>` by
  adding new ``hnswOptions`` index configurations
  (``maxEdges``, ``numEdgeCandidates``) that let advanced
  users tune graph construction for higher recall.

- Adds {+atlas-sp+} support in four new cloud regions:
  {+azure+} Brazil South (``brazilsouth``), {+azure+} Australia
  East (``australiaeast``), |AWS| EU West 3 (``eu-west-3``), and
  {+gcp+} US East 4 (``us-east4``).

- General Availability: Routes identical queries to the same search node
  using consistent hashing, which produces deterministic results, to improve
  the consistency of {+avs+} query results on search nodes.

- Adds support for customer-managed key encryption on dedicated
  {+fts+} nodes in {+azure+}, which enables you to use your own encryption
  keys to protect search node data at rest. To learn more, see
  :ref:`security-kms-encryption`.

.. _atlas_2026_04:

April 2026
----------

- Adds support for {+gcp+} Pub/Sub as a sink in :atlas:`Atlas Stream
  Processing </atlas-sp/overview/>`, allowing you to stream data with
  {+gcp-psc+} for private network connectivity.

- Public Preview: Adds support for the ``$rerank`` operator in
  :ref:`Atlas Search <atlas-search>`, enabling semantic re-ranking
  of search results to improve relevance.

- Adds additional metrics to the :ref:`third-party DataDog
  integration <datadog-integration>`, including database and
  namespace-level metrics for enhanced observability.

- Public Preview: Adds support for :ref:`vector field type
  <bson-data-types-vector>` on arrays of embeddings, enabling
  semantic search across nested subdocuments containing multiple
  embedding vectors.

- Adds support for automated Voyage AI embeddings in the LangChainJS
  framework, enabling you to use MongoDB
  :ref:`auto-embedded vector search indexes
  <bson-data-types-embedded-documents>` with JavaScript applications.

- Enables :ref:`cloud backup <backup-cloud-provider>` support for
  clusters deployed in the {+azure+} government environment.

- Enables configurable sampling for data model inference in
  {+Compass+} and Data Explorer. Specify the number of documents
  {+service+} samples when inferring a collection's schema.
  To learn more, see :ref:`atlas-ui-data-modeling`.

- Adds the uncompressed data size alongside compressed storage
  size for each collection in Data Explorer. Compare these sizes
  to identify collections with the most potential for space
  reclamation after compression. To learn more, see
  :ref:`atlas-ui-view-collections`.

- Adds CPU time to :ref:`Query Shape Insights <query-shape-insights>`,
  allowing you to identify and optimize resource-intensive
  operations and prioritize queries for cluster resource
  optimization.

- Improves :ref:`independent shard scaling <atlas-cluster-sharding>`
  by removing the two-tier zone gap limitation at the cluster
  level and adding support for asymmetric auto-scaling range
  configurations.

.. _atlas_2026_03:

March 2026
----------

- Introduces MongoDB Agent Skills, a package that injects
  MongoDB-specific engineering standards into AI agent development
  environments. The package provides six specialized capabilities
  covering schema design, query optimization, indexing, aggregation
  pipelines, data modeling, and {+service+} configuration. To
  learn more, see :ref:`ai-agents`.

- Adds support for high |cpu|, low |cpu|, and storage-optimized
  instance types for :ref:`Search nodes <what-is-search-node>` in
  additional {+aws+} regions, including ``AP_SOUTHEAST_5``,
  ``AP_SOUTHEAST_1``, ``EU_WEST_3``, ``EU_SOUTH_2``, ``AF_SOUTH_1``,
  ``AP_EAST_1``, ``AP_SOUTH_2``, ``AP_SOUTHEAST_3``,
  ``AP_SOUTHEAST_7``, ``EU_SOUTH_1``, ``EU_CENTRAL_2``,
  ``IL_CENTRAL_1``, ``MX_CENTRAL_1``, ``ME_CENTRAL_1``, and
  ``AP_SOUTHEAST_2``.

- Improves :ref:`disk auto-scaling <cluster-autoscaling>` to trigger
  during long-running operations such as shard drain operations,
  preventing clusters from running out of disk space without
  requiring manual intervention.

- Adds support for sending all :ref:`Atlas logs
  <export-logs-external-sinks>`, including {+fts+} and {+atlas-sp+}
  logs, directly to Datadog, Splunk, {+gcp+} Cloud Storage, {+azure+}
  Blob Storage, and any OpenTelemetry-compatible vendor, making it
  easier to analyze MongoDB logs alongside other telemetry in your
  existing observability platform.

- Introduces a new alert that fires when a potentially dangerous
  :ref:`database profiler <profiler>` configuration is detected
  on your cluster, such as profiling all operations or profiling with a
  zero-millisecond threshold. This alert helps prevent unintended
  performance degradation on production workloads.

- Adds an automatic copy region option for
  :ref:`snapshot distribution <snapshot-distribution>`, allowing |service|
  to automatically copy backups to all regions in your cluster and keep
  copy destinations in sync as your cluster topology changes, reducing
  the risk of gaps in regional backup coverage.

- Removes the Search Query Analytics feature from |service|. Related
  developer content and documentation have been retired.

- Improves Intelligent Workload Management
  :ref:`write blocking <iwm-always-on-protections>`
  to use dynamic range-based thresholds instead of static values,
  reducing unnecessary write blocking during disk scaling operations.

- Enables backup support for {+Dedicated-cluster+}s deployed in
  {+azure+} that have data exfiltration prevention policies
  enabled, allowing you to take backups while enforcing
  preventative controls against data exfiltration.

- Updates the {+atlas-ui+} read preference to default to
  :readmode:`secondaryPreferred`. This change was reverted in July 2026.

.. _atlas_2026_02:

February 2026
-------------

- Improves performance of {+azure+} clusters larger than 512 GB.

- Adds support for :ref:`lexical prefilters <vectorSearch-agg-pipeline-filter>` in
  {+avs+}, enabling
  accelerated queries by reducing unnecessary computational load
  during query time.

- Standardizes {+atlas-admin-api+} :ref:`rate limiting <api-rate-limiting>`
  to use the {+token-bucket+}. Rate limits vary by endpoint set and scope
  (organization, project, user, or IP address). This approach provides
  predictable performance with burst capability and adds response headers
  that offer visibility into rate limit quotas, current usage, and reset times.

- Adds port mapping support for
  :ref:`Google Private Service Connect (PSC) <private-endpoint-concepts>`,
  enabling more flexible network configurations for clusters using
  GCP private endpoints.

- Introduces new granular :ref:`built-in roles <user-roles>` for
  improved security posture, allowing finer control over user
  permissions.

- Adds ``twoPhaseCommitCoordinator`` metrics to the
  :ref:`Datadog integration <third-party-integrations>`, providing
  visibility into two-phase commit operations.

- Adds support for secretless authentication when using {+azure+} Key
  Vault with :ref:`Encryption at Rest <security-kms-encryption>`.
  Instead of providing static credentials, you authorize an
  |service|-managed {+azure+} Service Principal that authenticates
  using short-lived OAuth 2.0 tokens. This eliminates the need to
  create, store, and rotate client secrets.

  This update also introduces support for unversioned Key Vault key URIs
  (``/keys/<key-name>``), which automatically resolve to the latest
  enabled key version.

  To learn more, see :ref:`security-azure-kms-secretless`.

- Improves cluster scaling operations by allowing disk upscaling to
  proceed even when unrelated capacity constraints exist, reducing
  unnecessary delays during cluster updates.

- Adds quality and usability improvements to the
  :ref:`Data Model Visualization <atlas-ui-data-modeling>` feature,
  making it easier to understand your data structures.

- Adds support for SSE-KMS encryption when :ref:`exporting
  Atlas logs to Amazon S3 <export-logs-external-sinks>`, allowing
  you to use your own AWS KMS keys for log encryption.

- Enables sending database and audit logs directly to Amazon S3 for
  long-term storage and compliance requirements.

- Adds reCAPTCHA Breached Password Detection to help prevent use of
  compromised passwords during account creation and password changes.

.. _atlas_2026_01:

January 2026
------------

- Adds visibility into alert severity levels with the ability to
  override default severity settings for individual alert types.

- Reduces network transfer costs for :ref:`MongoDB Search <atlas-search>`
  nodes by optimizing data replication between search node instances.

- Adds new alerting for clusters using
  :ref:`Encryption at Rest <security-kms-encryption>` when nodes cannot
  start due to KMS network access issues. This helps identify
  misconfigured KMS IP access lists that prevent cluster nodes from
  starting successfully.

- Improves automatic recovery for clusters using
  :ref:`Encryption at Rest <security-kms-encryption>`. Clusters can now
  automatically recover after a KMS key becomes available again, even
  when cluster processes are disabled.

- Updates index build completion notifications to clearly identify
  MongoDB Vector Search indexes and provide relevant documentation
  links for running your first vector search query.

- Adds the ability to view plan details, including trigger information,
  when reviewing cluster configurations.

- Introduces experimental solution modals in
  :ref:`Query Profiler <query-profiler>` that suggest indexing
  solutions for unindexed queries.

- Allows you to retain existing :ref:`cloud backups <cloud-backup-overview>`
  when disabling cloud backup on a cluster.

- General Availability: :ref:`MongoDB Assistant for Cluster Builder
  <atlas-ai-cluster-assistant>` helps you configure optimal cluster
  settings using natural language.

- Adds :ref:`cloud backup <cloud-backup-overview>` support for GCP clusters
  with data exfiltration prevention policies enabled.


.. last-run: 2026-11-18
