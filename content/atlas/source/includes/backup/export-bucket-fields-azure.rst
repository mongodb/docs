.. list-table::
   :header-rows: 1
   :widths: 25 60 15

   * - Request Body Field
     - Value
     - Necessity

   * - ``cloudProvider``
     - ``AZURE``
     - Required

   * - ``bucketName``
     - Name of the {+az-bs+} Container that is authorized to receive
       |service| {+Cloud-Backup+} snapshots. To set up |service|
       access to this container, see the :ref:`Prerequisites
       <cloud-backup-export-prereqs-azure>` section.
     - Required

   * - ``roleId``
     - Unique 24-hexadecimal character string that identifies the
       |azure| Service Principal that |service| uses to
       access the {+az-bs+}.

       To learn more, see :ref:`manage-azure-access`.
     - Required

   * - ``serviceUrl``
     - Service endpoint of your {+az-bs+} account.

       To learn more,
       see the :azure:`Azure Documentation </storage/common/storage-account-get-info?tabs=azure-cli#get-service-endpoints-for-the-storage-account>`.
     - Required

   * - ``requirePrivateNetworking``
     - Defaults to ``false``, which exports snapshots to the container
       over the public network. Set to ``true`` to export snapshots
       to this container over |azure| PrivateLink. If set to ``true``,
       {+service+} uses the private endpoint you created in the
       :ref:`Prerequisites <cloud-backup-export-prereqs-azure>` section to
       export snapshots to the container over a private connection.
     - Optional

.. example::

   The following request body creates an export bucket configuration
   for an existing {+az-bs+} container named ``exemplary-container``.
   This {+service+} bucket configuration requires {+service+} to
   export all snapshots over a private endpoint.

   .. code-block:: javascript

      {
        "cloudProvider": "AZURE",
        "roleId": "668c5f0ed436263134491592",
        "bucketName": "exemplary-container",
        "serviceUrl": "https://<storage-account>.blob.core.windows.net/exemplary-container",
        "requirePrivateNetworking": true
      }
