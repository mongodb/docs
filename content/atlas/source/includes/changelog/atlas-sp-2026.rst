.. _atlas-sp-20261214:

14 December 2026 Release
------------------------

- Adds pipeline sampling to the visual builder in the {+atlas-ui+}.
  Preview live documents and see how each stage applies to them as you
  create or edit a stream processor. To learn more, see
  :ref:`atlas-sp-manage-processor-create`.
- Adds streaming materialized views as a Private Preview feature. To
  learn more, see :ref:`atlas-sp-materialized-views`.

.. _atlas-sp-20261209:

9 December 2026 Release
-----------------------

- Updates regional failover to use ``resumeFromCheckpoint`` instead of
  ``clearCheckpoints``. The ``failover.clearCheckpoint`` field in the
  {+atlas-admin-api+} is deprecated in favor of the new
  ``resumeFromCheckpoint`` field.
- Requires that your {+service+} roles cover the requested
  ``dbRoleToExecute`` when you create or update a cluster connection.
- Fixes an issue where the processor counts in the workspace overview
  included hidden internal test processors.
- Improves the link in alerts to redirect directly to {+atlas-sp+}
  private networking.

.. _atlas-sp-20261119:

19 November 2026 Release
------------------------

- Adds asynchronous endpoint creation and additional endpoint details
  to the {+atlas-sp+} endpoint page in the {+atlas-ui+}.
- Improves load performance of the {+atlas-sp+} page in the
  {+atlas-ui+}.
- Adds sorting and filtering to the workspace page in the
  {+atlas-ui+}. You can sort by date created and filter by status,
  errors, region, and provider.
- Adds a button to view monitoring from the stream processor page in
  the {+atlas-ui+}.

.. _atlas-sp-20261104:
.. _atlas-sp-20261112:

12 November 2026 Release
------------------------

- Adds support for |azure| Blob Storage in the ``$iceberg`` stage. To
  learn more, see :ref:`$iceberg <atlas-sp-agg-iceberg>`.
- Adds support for the ``unity`` and ``horizon`` catalog types in the
  ``$iceberg`` stage, which write {+iceberg+} tables to Databricks Unity
  Catalog and Snowflake Horizon catalogs. The new catalog types support
  {+aws+} |s3| and |azure| Blob Storage. To learn more, see
  :ref:`atlas-sp-iceberg-catalogs`.
- Adds the Data Catalog connection type to the connection registry. To
  learn more, see :ref:`atlas-sp-add-connection`.

.. _atlas-sp-20261029:

29 October 2026 Release
-----------------------

- Adds support for |aws| PrivateLink for {+atlas-sp+} workspaces. To
  learn more, see :ref:`atlas-sp-manage-workspace-private-endpoint`.

.. _atlas-sp-20261008:

8 October 2026 Release
----------------------

- Adds support for ``asia-south1`` in {+gcp+} regions.
  
.. _atlas-sp-20261006:

6 October 2026 Release
----------------------

- Adds nested schema inference to the ``$iceberg`` stage. To learn
  more, see :ref:`$iceberg <atlas-sp-agg-iceberg>`.

.. _atlas-sp-20260923:

23 September 2026 Release
-------------------------

- Shows the outbound |aws| account IDs that you use to set up private
  networking in the {+atlas-ui+}.
- Fixes a bug where Streams Monitoring showed ``0`` for processor
  message metrics when no metrics data was available. Streams
  Monitoring now shows that no data is available instead of ``0``.

.. _atlas-sp-20260910:

10 September 2026 Release
-------------------------

- Adds support for a cron schedule in the ``$source`` stage. To learn
  more, see :ref:`atlas-sp-agg-source-syntax-cron`.

.. _atlas-sp-20260903:

3 September 2026 Release
------------------------

- Adds support for vertical autoscaling. To learn more, see
  :ref:`atlas-sp-autoscaling`.
- Adds support for ``us-west1`` in {+gcp+} and ``northeurope``,
  ``eastasia``, and ``southeastasia`` in |azure| regions.
- Improves change stream source initial sync so that it can copy
  collections whose ``_id`` values span multiple BSON types, such as
  ``ObjectId``, ``string``, ``numeric``, ``date``, and ``UUID``. To
  learn more, see
  :ref:`atlas-sp-multi-collection-initial-sync`.

.. _atlas-sp-20260901:

1 September 2026 Release
------------------------

- Updates the ``$iceberg`` aggregation stage to write files to
  {+aws+} S3 using the ``s3://`` scheme instead of the ``s3a://``
  scheme, which increases compatibility with external query
  engines. To learn more, see
  :ref:`$iceberg <atlas-sp-agg-iceberg>`.

.. _atlas-sp-20260827:

27 August 2026 Release
----------------------

- Fixes a bug where {+atlas-sp+} did not support audit logs in ``us-east-2``,
  ``eu-west-3``, and ``ap-northeast-2``.

.. _atlas-sp-20260819:

19 August 2026 Release
----------------------

- Adds Private Link support for the :pipeline:`$externalFunction`
  aggregation stage. To learn more, see
  :ref:`atlas-sp-pl-aws-lambda-add`.

.. _atlas-sp-20260805:

5 August 2026 Release
---------------------

- Adds support for parallelism in the :pipeline:`$externalFunction` aggregation
  stage.

.. _atlas-sp-20260804:

4 August 2026 Release
---------------------

- Adds the :authrole:`Project Stream Processing Manager` role. To
  learn more, see :ref:`project-roles`.
- Adds support for creating an {+aws+} Confluent Enterprise cluster
  Private Link connection without a ``dnsDomain`` value. To learn
  more, see :ref:`atlas-sp-pl-kafka-add`.
- Adds a modal in the {+atlas-ui+} for checkpoint clearing when
  editing a stream processor.
- Adds new activity feed events for {+atlas-sp+}.

.. _atlas-sp-20260714:

14 July 2026 Release
--------------------

- Adds support for the :pipeline:`$vectorSearch` pipeline stage.

.. _atlas-sp-20260709:

9 July 2026 Release
-------------------

- Improves how Kafka source stream processors distribute processing
  across partitions during periods of heavy load, resulting in more
  even processing.
- Adds stream processor CPU and memory usage to the
  :guilabel:`Monitoring` tab in the {+atlas-ui+}. To learn more, see
  :ref:`atlas-sp-monitoring-ui`.

.. _atlas-sp-20260630:

30 June 2026 Release
---------------------

- Adds general availability support for writing to {+iceberg+}
  tables using the ``$iceberg`` aggregation stage. To learn more,
  see :ref:`$iceberg <atlas-sp-agg-iceberg>`.

.. _atlas-sp-20260623:

23 June 2026 Release
--------------------

- Adds support for regional failover. To learn more, see
  :ref:`atlas-sp-architecture-failover`.

.. _atlas-sp-20260618:

18 June 2026 Release
--------------------

- Overhauls the UI experience for creating and editing a stream
  processor. To learn more, see
  :ref:`atlas-sp-manage-processor-create`.
- Adds read-only access to the :guilabel:`Edit Connection` page for
  in-use connections from a connection registry entry. A banner
  indicates that you must stop processors using the connection before
  making any changes. Previously, you had to stop processors using the
  connection to view its details. To learn more, see
  :ref:`atlas-sp-manage-connection-view`.
- Improves error messaging when creating a pipeline in the
  {+atlas-ui+}.

.. _atlas-sp-20260615:

15 June 2026 Release
---------------------

- Adds support for multi-collection ``initialSync``. To learn more,
  see :ref:`atlas-sp-agg-source-syntax-coll`.
- Adds an ``addedParallelism`` field to
  :method:`sp.processor.stats()` that reports the additional
  parallelism the stream processor has configured, calculated as the
  sum of ``(parallelism - 1)`` across every stage that sets a
  ``parallelism`` value greater than ``1``. To learn more, see
  :ref:`atlas-sp-manage-processor-stats`.

.. _atlas-sp-20260611:

11 June 2026 Release
--------------------

- Adds the ability to change the tier of a stream processor in
  {+mongosh+}. To learn more, see :method:`sp.processor.modify()`.

.. _atlas-sp-20260605:

5 June 2026 Release
-------------------

- Adds the ability to change the tier of a {+spw+} in the {+atlas-ui+}.
- Adds direct links to the :guilabel:`Visual Builder` and
  :guilabel:`JSON editor` on empty {+spw+} cards.
- Fixes a bug where connection names could contain special characters
  other than ``.``, ``-``, ``*``, and ``_``.
- Fixes a bug where the :oas-bump-atlas-op:`Get One Stream Processor
  <getgroupstreamprocessor>` endpoint returns an HTTP 400 rather than a
  404 when the stream processor doesn't exist.

.. _atlas-sp-20260525:

25 May 2026 Release
-------------------

- Integrates an improvement to ``initialSync`` memory handling.

.. _atlas-sp-20260507:

7 May 2026 Release
------------------

- Adds support for the ``brazilsouth`` and ``australiaeast`` in |azure|,
  ``eu-west-3`` in {+aws+}, and ``us-east4`` in {+gcp+} regions.
- Adds support for private networking for |azure| Blob Storage
  connections. To learn more, see :ref:`atlas-sp-pl-azure-blob-add`.
- Fixes an issue that returned an incorrect HTTP status code when
  a workspace is not found.
- Adds a display of the {+aws-pl+} cost for {+aws-kinesis+} and
  S3 connections in the {+atlas-ui+}.
- Fixes a UI issue where {+gcp-psc+} costs were not displaying
  correctly for {+gcp+} workspaces.
- Removes the source message consumption and sink message delivery
  panels in the stream processor metrics UI when the source or
  sink does not support per-target statistics.
- Fixes an invalid field in the Kinesis sink template in the
  Pipeline Visual Builder.
- Adds a ``tier`` option to the
  :oas-bump-atlas-op:`Create One Stream Processor
  <creategroupstreamprocessor>` endpoint in the
  {+atlas-admin-api+}.

.. _atlas-sp-20260428:

28 April 2026 Release
---------------------

- Integrates fixes for latency stats for ``$lookup`` when not using 
  parallelism.
- Adds the :oas-bump-atlas-op:`metricThreshold <creategroupalertconfig>`
  object and deprecates the legacy ``threshold`` object to fix Terraform
  resource creation issues without breaking backward compatibility.

.. _atlas-sp-20260415:

15 April 2026 Release
---------------------

- Adds support for {+gcp+} Pub/Sub as a sink. To learn more, see 
  :ref:`{+gcp+} Pub/Sub Connections <atlas-sp-add-connection>`.
- Adds support for uploading processor definitions directly from
  local ``.json`` files using a new :guilabel:`Upload file` button
  on the JSON Editor UI page.

.. _atlas-sp-20260406:

6 April 2026 Release
--------------------

- Adds support for |azure| Blob Storage as a sink. To learn more, see
  :ref:`Azure Blob Storage <sp-emit-azure-blob>` (``$emit`` stage) and
  :ref:`Azure Blob Storage Connections <atlas-sp-add-connection>`.

.. _atlas-sp-20260325:

25 March 2026 Release
---------------------

- Replaces the test icon with a labeled :guilabel:`TEST` button for Sample, 
  {+kafka+}, and {+service+} connections.
- Blocks deletion of clusters that stream processors still reference.
- Allows changing {+kafka+} connection authentication between ``PLAIN`` 
  and ``OIDC`` in the connection registry.
- Adds additional validation for {+kafka+} bootstrap server hostnames.

.. _atlas-sp-20260216: 

16 February 2026 Release
------------------------ 

- Enables project-level streams auditing by default and removes the
  :guilabel:`Streams Auditing` toggle from the :guilabel:`Database &
  Network Access > Security > Advanced` page in the {+atlas-ui+}. Audit
  logs are now always-on and non-deletable to meet security and
  compliance expectations. To learn more about {+atlas-sp+} auditing,
  see :ref:`atlas-sp-security`.
- Adds a real-time status (``Ready``, ``Pending``, ``Failed``,
  ``Deleting``) to the {+atlas-ui+} when you :ref:`view connections in
  the connection registry <atlas-sp-manage-connection-view>`.
- Adds support for {+aws-kinesis+} connections as source and sink
  options when you :ref:`Create a Stream Processor
  <atlas-sp-manage-processor-create>` in the {+atlas-ui+}.
- Adds support for the :oas-atlas-op:`Download Operational Logs for One
  Atlas Stream Processing Workspace
  <downloadGroupStreamOperationalLogs>` endpoint in the
  {+atlas-admin-api+} to download operational logs for {+atlas-sp+}
  workspaces or stream processors.  
- Fixes an issue that prematurely marked streams connections as
  ``Ready`` while the underlying {+service+} cluster was still
  provisioning.
- Fixes an issue where the ``modifyStreamProcessor`` action was
  unavailable for role assignment.
- Improves error handling for the operations to start, stop, and delete
  stream processors.
- Improves validation for Azure Event Hub connections to ensure only
  valid Namespace ARM URIs are accepted.

.. _atlas-sp-20260107: 

7 January 2026 Release
----------------------

- Adds support for `Avro serializarion <https://avro.apache.org/>`__.
- Adds support for integrations with `Confluent Schema Registry <https://docs.confluent.io/platform/current/schema-registry/index.html#sr-for-product>`__.
- Allows writing over an HTTPS connection using :ref:`$https <atlas-sp-agg-https>` as a final stage in a pipeline.
