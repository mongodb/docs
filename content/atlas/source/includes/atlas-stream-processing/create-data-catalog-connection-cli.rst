.. DRAFT FOR ENGINEERING REVIEW (DOCSP-65794). The configuration file
   keys mirror the Atlas Admin API StreamsDataCatalogConnection schema.
   Confirm with engineering that the Atlas CLI accepts the same keys
   and nesting, and that the example command and flags are correct.

Add a Data Catalog Connection through the {+atlas-cli+}
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

To add a data catalog connection to your {+spw+} through the
{+atlas-cli+}, follow these steps:

.. procedure::
   :style: normal

   .. step:: Gather your catalog credentials.

      To set up your catalog and create these credentials, see
      :ref:`atlas-sp-iceberg-catalogs`.

      - For a Databricks Unity catalog, note the client ID and client
        secret of your Databricks service principal.
      - For a Snowflake Horizon catalog, note your Snowflake account
        identifier, service user, and role. Locate the private key of
        the key pair for the service user.

   .. step:: Create a configuration file.

      Create a JSON configuration file for the connection. Set the
      following key-value pairs for all data catalog connections:

      .. list-table::
         :widths: 35 65
         :header-rows: 1

         * - Key
           - Value

         * - ``name``
           - Name for the connection.

         * - ``type``
           - ``"DataCatalog"``

         * - ``catalogProvider``
           - ``"DATABRICKS_UNITY"`` or ``"SNOWFLAKE_HORIZON"``. You
             can't change this value after you create the connection.

         * - ``catalogUrl``
           - HTTPS URL of your catalog. For Databricks Unity, use your
             workspace URL on ``cloud.databricks.com`` or
             ``azuredatabricks.net``. For Snowflake Horizon, use your
             account URL on ``snowflakecomputing.com``.

      For a Databricks Unity connection, also set the following
      key-value pairs:

      .. list-table::
         :widths: 35 65
         :header-rows: 1

         * - Key
           - Value

         * - ``databricks.authentication.clientId``
           - Client ID of your Databricks service principal.

         * - ``databricks.authentication.clientSecret``
           - Client secret of your Databricks service principal.

      The following example shows a configuration file for a
      Databricks Unity connection:

      .. code-block:: json

         {
           "name": "<connection-name>",
           "type": "DataCatalog",
           "catalogProvider": "DATABRICKS_UNITY",
           "catalogUrl": "https://<workspace>.cloud.databricks.com",
           "databricks": {
             "authentication": {
               "clientId": "<client-id>",
               "clientSecret": "<client-secret>"
             }
           }
         }

      For a Snowflake Horizon connection, also set the following
      key-value pairs:

      .. list-table::
         :widths: 35 65
         :header-rows: 1

         * - Key
           - Value

         * - ``snowflake.authentication.account``
           - Snowflake account identifier.

         * - ``snowflake.authentication.user``
           - Snowflake service user.

         * - ``snowflake.authentication.role``
           - Snowflake role that the service user assumes.

         * - ``snowflake.authentication.privateKey``
           - Private key of the key pair for the service user.

      The following example shows a configuration file for a
      Snowflake Horizon connection:

      .. code-block:: json

         {
           "name": "<connection-name>",
           "type": "DataCatalog",
           "catalogProvider": "SNOWFLAKE_HORIZON",
           "catalogUrl": "https://<account>.snowflakecomputing.com",
           "snowflake": {
             "authentication": {
               "account": "<account-identifier>",
               "user": "<service-user>",
               "role": "<role>",
               "privateKey": "<private-key>"
             }
           }
         }

   .. step:: Create the data catalog connection.

      .. include:: /includes/extracts/atlas-streams-connections-create.rst

      The {+atlas-cli+} accepts ``clientSecret`` and ``privateKey``
      only when you create or update a connection. It doesn't return
      them in command output.

.. include:: /includes/atlas-stream-processing/data-catalog-credential-expiry.rst

.. include:: /includes/atlas-stream-processing/data-catalog-stage-support.rst
