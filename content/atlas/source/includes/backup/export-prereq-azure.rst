.. procedure::
   :style: normal

   .. step:: Set up an |azure| Service Principal

      Set up an |azure| :ref:`Service Principal with an access policy
      <manage-azure-access>` for your |service| project.

   .. step:: Assign storage roles to your Service Principal

      Assign the *Storage Blob Delegator* and *Storage Blob Data
      Contributor* roles to your |azure| `Service Principal
      <https://learn.microsoft.com/en-us/powershell/azure/create-azure-service-principal-azureps>`__.

      To assign the roles to your Service Principal, you need the
      following information:

      - `Service Principal ID <https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/how-to-view-managed-identity-service-principal?pivots=identity-mi-service-principal-portal>`__
      - :azure:`Subscription ID </azure-portal/get-subscription-tenant-id>`
      - :azure:`Resource Group Name </azure-resource-manager/management/manage-resource-groups-portal>`
      - :azure:`Storage Account Name </storage/common/storage-account-get-info>`
      - :azure:`Container Name </storage/blobs/blob-containers-portal>`

      .. list-table::
         :widths: 20 80
         :header-rows: 1

         * - Role
           - Description

         * - Storage Blob Delegator
           - This allows the Service Principal to sign SAS tokens to
             access the |azure| Storage Container. To assign this
             role, run the following command:

             .. code-block:: shell
                :copyable: true

                az role assignment create --assignee-object-id <service-principal-id> --role "Storage Blob Delegator" --scope /subscriptions/<subscription-id>/resourceGroups/<resource-group-name>/providers/Microsoft.Storage/storageAccounts/<storage-account-name>

         * - Storage Blob Data Contributor
           - This allows read, write, and delete blob access for the
             |azure| Storage Container. To assign this role, run the
             following command:

             .. code-block:: shell
                :copyable: true

                az role assignment create --assignee-principal-type ServicePrincipal --assignee-object-id <service-principal-id> --role "Storage Blob Data Contributor" --scope /subscriptions/<subscription-id>/resourceGroups/<resource-group-name>/providers/Microsoft.Storage/storageAccounts/<storage-account-name>/blobServices/default/containers/<container-name>

   .. step:: (Optional) Create a {+Cloud-Backup+} private endpoint for export over |azure| PrivateLink

      If you want to enable snapshot exports over |azure| PrivateLink,
      create a {+Cloud-Backup+} PrivateLink endpoint using the
      :atlascli:`atlas api cloudBackups createBackupPrivateEndpoint
      </command/atlas-api-cloudBackups-createBackupPrivateEndpoint/>`
      command, or by sending a ``POST`` request to the
      {+Cloud-Backup+} :oas-bump-atlas-op:`Create One Object Storage
      Private Endpoint <creategroupbackupprivateendpoint>` endpoint.

      .. note::

         You can only create a {+Cloud-Backup+} private endpoint using
         the {+atlas-admin-api+} or {+atlas-cli+}. If you configure
         your export bucket in the {+atlas-ui+}, create the private
         endpoint using the {+atlas-admin-api+} or {+atlas-cli+}
         first, then return to the {+atlas-ui+} to configure the
         export bucket.

      Before you create the private endpoint, assign the *Reader* role
      to your Service Principal, scoped to your storage account.
      {+service+} uses this role to resolve and verify the |azure|
      Resource Manager (ARM) resource ID of your storage account. To
      assign this role, run the following command:

      .. code-block:: shell
         :copyable: true

         az role assignment create --assignee-object-id <service-principal-id> --role "Reader" --scope /subscriptions/<subscription-id>/resourceGroups/<resource-group-name>/providers/Microsoft.Storage/storageAccounts/<storage-account-name>

      To export over |azure| PrivateLink, your {+az-bs+} account's
      ``publicNetworkAccess`` setting can be ``Disabled``. {+service+}
      exports snapshots to the account through the private endpoint
      instead of the public network.

      In the request body file, specify the following parameters:

      .. list-table::
         :header-rows: 1
         :widths: 25 60 15

         * - Request Body Parameter
           - Value
           - Necessity
         * - ``cloudProvider``
           - ``AZURE``
           - Required
         * - ``serviceUrl``
           - Service endpoint of the {+az-bs+} account that you want
             to export snapshots to. To learn more, see the
             :azure:`Azure documentation
             </storage/common/storage-account-get-info?tabs=azure-cli#get-service-endpoints-for-the-storage-account>`.
           - Required
         * - ``roleId``
           - Unique 24-hexadecimal character string that identifies
             the |azure| Service Principal that you created in the
             prerequisites. To learn more, see
             :ref:`manage-azure-access`.
           - Required
         * - ``vpcRegionName``
           - The |azure| region of the source cluster whose snapshots
             you export. {+service+} provisions the private endpoint
             in this region. This can be the same or a different
             region from your {+az-bs+} account. If you omit this
             parameter, {+service+} uses the region of your {+az-bs+}
             account.
           - Optional
         * - ``storageAccountResourceId``
           - :azure:`Azure Resource Manager (ARM) resource ID
             </azure-resource-manager/management/manage-resources-portal>`
             of your storage account. If your Service Principal does
             not have subscription-level list permissions, provide
             this parameter so that {+service+} can identify the
             storage account directly instead of enumerating
             subscriptions. This value must reference the same
             storage account as ``serviceUrl``.
           - Optional

      .. example::

         The following request body file defines an |azure| backup
         private endpoint that {+service+} can use to export
         snapshots to a {+az-bs+} account over a private connection:

         .. code-block:: javascript
            :caption: backup-private-endpoint-payload.json

            {
              "cloudProvider": "AZURE",
              "serviceUrl": "https://<storage-account>.blob.core.windows.net",
              "roleId": "<service-principal-role-id>"
            }

         Run the following command to create the backup private
         endpoint:

         .. code-block:: bash

            atlas api cloudBackups createBackupPrivateEndpoint --file=<path>/backup-private-endpoint-payload.json

      After you create the private endpoint, approve the private
      endpoint connection on your {+az-bs+} account. The new private
      endpoint has a ``PENDING_ACCEPTANCE`` status until you approve
      it. {+service+} doesn't use your Service Principal to approve the
      connection. Approve it with an |azure| identity that has
      permission to approve private endpoint connections on your
      storage account.

      a. In the |azure| portal, go to your storage account.

      #. Go to :guilabel:`Networking`, then
         :guilabel:`Private endpoint connections`.

      #. Approve the pending connection from {+service+}.

      #. Wait until the private endpoint status is ``ACTIVE``. To check
         the status, run the
         :atlascli:`atlas api cloudBackups getBackupPrivateEndpoint
         </command/atlas-api-cloudBackups-getBackupPrivateEndpoint/>`
         command.

      Until the private endpoint is ``ACTIVE``, export bucket
      configurations with ``requirePrivateNetworking`` set to ``true``
      and snapshot exports over the private endpoint fail with a
      ``NO_ACTIVE_OBJECT_STORAGE_PRIVATE_ENDPOINT`` error.

      .. important::

         If you rename, move, or delete the {+az-bs+} account
         associated with a private endpoint, the endpoint fails.
         {+service+} can't export snapshots to that account until you
         replace the private endpoint. You can't create a new private
         endpoint for the same storage account and region while the
         existing endpoint exists, even if the existing endpoint is in
         a ``FAILED`` state. To replace the endpoint, delete the
         existing private endpoint using the
         :atlascli:`atlas api cloudBackups deleteBackupPrivateEndpoint
         </command/atlas-api-cloudBackups-deleteBackupPrivateEndpoint/>`
         command, then create a new private endpoint.
