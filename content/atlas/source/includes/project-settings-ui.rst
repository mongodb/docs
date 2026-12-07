You can set the following settings in the {+atlas-ui+}:

Project Name
~~~~~~~~~~~~

The :guilabel:`Project Name` setting sets your project's name.

You must have the :authrole:`Project Owner` role for the
project or the :authrole:`Organization Owner` role for the
project's organization to edit the project name.

Project Time Zone
~~~~~~~~~~~~~~~~~

The :guilabel:`Project Time Zone` setting sets your project's time zone.
This affects the maintenance window timezone and alerts, but not the timezone
set for individual user accounts. [#user-settings]_

There is also a :guilabel:`User Preferences` timezone, which
only affects the activity feed.

Tags
~~~~

The :guilabel:`Tags` setting allows you to label and organize your projects with key-value
pairs. To learn more, see :ref:`project-tags`.

Project Operations Contacts
~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Project Operations Contacts` card lets you specify
one or more email addresses for project notifications. Operations
contacts don't require |service| user accounts.

Use a distribution list instead of individual email addresses to help
ensure consistent communication.

By default, |service| sends proactive product notifications, such as
planned cluster maintenance and feature deprecations, to project
operations contacts. You can also :ref:`configure default or custom
project alerts <configure-alerts>` to send notifications to these
contacts in addition to the current recipients. For example, if you
send all project alerts to operations contacts, they receive default
alert notifications that |service| also sends to
:authrole:`Project Owners <Project Owner>`.

The :guilabel:`Project Operations Contacts` card is separate from the
:guilabel:`Operational Email Reports` card. Changes to operations
contacts don't affect your operational email report settings.

To add, edit, or clear project operations contacts, you must have the
:authrole:`Project Owner` role for the project or the
:authrole:`Organization Owner` role for the project's organization.
Project members without these roles can view the configured addresses
but can't edit them.

Keep the following limits in mind when you add addresses:

- Each address can contain up to 254 characters.
- Each project can have up to 100 operations contact addresses.
- All addresses for a project combined can contain up to 1,024
  characters.

When you add, update, or clear project operations contacts, |service|
records a ``PROJECT_OPERATIONS_CONTACT_MODIFIED`` event in the project's
:ref:`Activity Feed <activity-feed>`. |service| doesn't send a
contact-change email by default. To receive notifications for this
event, :ref:`configure an alert <configure-alerts>` for it.

Connect via Peering Only (GCP and Azure)
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Connect via Peering Only (GCP and Azure)` setting allows you to enable or disable
connections between MongoDB Atlas dedicated {+clusters+} and public |ipaddr| addresses outside
of the peered |vpc|/VNet. You can only enable or disable this setting when there are no
active dedicated GCP or Azure {+clusters+} in your project.

:gold:`IMPORTANT:` This feature has been deprecated. Existing {+clusters+} can
continue to use this feature. Use both Standard and Private
IP for Peering connection strings to connect to your project.
These connection strings allow you to connect using both
|vpc|/VNet Peering and allowed public IP addresses. To
learn more about support for multiple connection strings, see
:dochub:`this FAQ <atlas-horizon-faq>`.

Using Custom DNS on AWS with VPC Peering
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Using Custom DNS on AWS with VPC Peering` setting allows you
to expose a second connection string for your dedicated |service| {+clusters+}
on |aws| that resolves to private IPs.

Enable this setting if you use custom DNS that cannot take
advantage of |aws| built-in split-horizon DNS across a VPC peering
connection.

|service| displays this setting only when you
:ref:`enable network peering on AWS <vpc-peering>`.

Multiple Regionalized Private Endpoints
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Multiple Regionalized Private Endpoints` setting allows you
to create more than one :ref:`Private Endpoint <private-endpoint>` in more than one
region for multi-region and global sharded {+clusters+}.

Enable this setting if you want to connect to multi-region or
global sharded {+clusters+} using private endpoints.

.. include:: /includes/admonitions/warnings/regionalized-pls-change-connection-strings.rst

.. include:: /includes/enable-regionalized-privatelink.rst

Collect Database Specific Statistics
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Collect Database Specific Statistics` setting allows you to enable or
disable the collection of database statistics in :ref:`cluster metrics <monitor-cluster-metrics>`.

Data Validation
~~~~~~~~~~~~~~~

The :guilabel:`Data Validation` setting controls automatic data validation
for all clusters in the project.

|service| validates data consistency across all clusters in a project by comparing data across replica set nodes. For clusters
with encryption at rest using customer-managed keys, validation requires
decrypting data with your key and stores inconsistency details for up to
90 days and run metadata for up to 3 years.

To learn more, see :ref:`data-validation`.

Set Preferred Cluster Maintenance Start Time
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Set Preferred Cluster Maintenance Start Time` setting allows you to set
which hour of the day |service| starts weekly maintenance on your cluster.

To learn more about {+cluster+} maintenance windows, see
:ref:`configure-maintenance-window`.

Project Overview
~~~~~~~~~~~~~~~~

The :guilabel:`Project Overview` setting sets the project landing page to :guilabel:`Overview`.

:guilabel:`Overview` is a home page for |service| that displays
modules for common |service| actions.

|service| enables the :guilabel:`Overview` page by default. To
enable or disable the :guilabel:`Overview` page, you must have the
:authrole:`Project Owner` role.

Real Time Performance Panel
~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Real Time Performance Panel` setting allows you to see real-time
metrics from your MongoDB database.

Data Explorer
~~~~~~~~~~~~~

The :guilabel:`Data Explorer` setting allows you to query your database with
a graphical interface.

.. include:: /includes/fact-disable-de-limitations-nested.rst

Performance Advisor and Profiler
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Performance Advisor and Profiler` setting allows you to analyze
database logs and receive performance improvement recommendations.

Schema Advisor
~~~~~~~~~~~~~~

The :guilabel:`Schema Advisor` setting allows you to receive customized recommendations to optimize your
data model and enhance performance.

Disable this setting to disable schema suggestions in the
:ref:`Performance Advisor <performance-advisor>` and the
:ref:`{+atlas-ui+} <atlas-ui-dbs>`.

Managed Slow Operations
~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Managed Slow Operations` setting dynamically sets the
:ref:`Slow Query Threshold <pa-slow-queries>` based on execution times
of operations across your cluster.

Disable this feature to set a fixed, user-specified slow query threshold.

.. _enable-extended-storage:

Enable Extended Storage Sizes
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Enable Extended Storage Sizes` setting allows you to configure
{+clusters+} with greater maximum storage than the standard limit.
Only {+clusters+} which meet the following criteria support extended storage:

- The {+cluster+} is on |azure|, |aws|, or |gcp|
- If the {+cluster+} is on |azure|, it is configured with enhanced type disks and in one of the
  following :ref:`regions that support extended storage <microsoft-azure-storage-supported-regions>`

.. include:: /includes/fact-extend-storage-limitations.rst

Native Reranking: $rerank Aggregation Stage
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Native Reranking: $rerank Aggregation Stage` setting can
enable or disable the :ref:`$rerank aggregation stage
<rerank-agg-pipeline>`. To learn more, see :ref:`rerank-enable-disable`.

If you enable Native Reranking, you can use the :pipeline:`$rerank` stage
in your aggregation pipelines to reorder input documents by using |voyage|'s
:website:`reranking models </docs/voyageai/models/rerankers/>`. This stage
returns those documents sorted by relevance to the query. To learn more
about ``$rerank``, see :ref:`$rerank <rerank-agg-pipeline>`.

|service| uses |voyage| reranking models, which incur usage-based costs.
The model inference platform runs on MongoDB infrastructure in a |gcp|
cloud deployment in a US region. To learn more about billing for Native
Reranking, see :ref:`native-reranking-billing`.

The :pipeline:`$rerank` stage is available only on clusters running
MongoDB 8.3 or later, and it is disabled by default.

Query Shape Reports
~~~~~~~~~~~~~~~~~~~~

The :guilabel:`Query Shape Reports` setting controls whether
|service| sends Query Shape Report emails to
:authrole:`Project Owner` users in your project. The report
summarizes inefficient query shapes for the clusters that
you select in your project.

|service| automatically subscribes the first cluster in a
project that receives a
:alert:`Query Targeting: Scanned Objects / Returned` alert.
To learn more, see :ref:`query-shape-reports`.

Only users with the :authrole:`Project Owner` role can change
this setting. The setting applies to the entire project. You
cannot subscribe or unsubscribe individual users, but you
can change which clusters the report covers.

Delete Charts
~~~~~~~~~~~~~

.. include:: /includes/fact-delete-charts-warning-nested.rst

The :guilabel:`Delete Charts` setting allows :authrole:`Project Owners <Project Owner>` to
delete the |charts| instance associated with your project. This setting is only visible
if you have :charts:`created a Charts instance </launch-charts>` for your project.

.. include:: /includes/fact-recreate-charts-instance.rst

Delete Project
~~~~~~~~~~~~~~

The :guilabel:`Delete Project` setting allows you to delete a project by clicking
the :guilabel:`Delete Project` button.

.. include:: /includes/fact-project-delete-criteria.rst

.. [#user-settings]
   To modify your user settings, click on your user name in the
   upper-right-hand corner and select :guilabel:`Account`.