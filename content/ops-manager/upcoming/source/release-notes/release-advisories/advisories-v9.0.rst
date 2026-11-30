Before upgrading |onprem| from 8.0 to 9.0, review the following considerations:

Backing Databases
~~~~~~~~~~~~~~~~~

|onprem| 9.0.0 requires a minimum of MongoDB 7.0 for |onprem| backing
databases.

.. include:: /includes/fact-opsmanager-backingdb-version.rst

.. important::

   - Deprecates |onprem| support for MongoDB 7.0 backing databases.
     MongoDB recommends MongoDB 8.0 or later for backing databases.

Compatible MongoDB Tools
~~~~~~~~~~~~~~~~~~~~~~~~

If |onprem| manages your MongoDB Tools, Ops Manager upgrades the tool
versions automatically when you upgrade |onprem|.

If you run |onprem| 9.0.x in :ref:`local mode <om-use-local-mode>`,
you must download and install the latest version of `mongosh
<https://www.mongodb.com/docs/mongodb-shell/install/>`__ and the
:dl:`MongoDB Database Tools TGZ package <database-tools>` version
listed in the :ref:`Database Tools Compatibility table
<ops-manager-dbtools-compatibility>` to the ``versions`` directory.

The Download page offers only the latest Database Tools release. To
download the compatible version instead, see `Archived releases
<https://www.mongodb.com/download-center/database-tools/releases/archive/>`__.

|onprem| Platform Support
~~~~~~~~~~~~~~~~~~~~~~~~~

- Adds |onprem| support for RedHat Enterprise Linux 10.
- Adds |onprem| support for Debian 13.
- Adds |onprem| support for SUSE Linux Enterprise Server 16.
- Removes |onprem| support for Amazon Linux v2 LTS.
- Removes |onprem| support for Debian 11.

.. important::

   - Deprecates |onprem| support for Debian 12. MongoDB recommends
     Debian 13.

Automation Support Changes
~~~~~~~~~~~~~~~~~~~~~~~~~~

- Removes support for automating, monitoring, and backing up MongoDB
  versions 5.0 and earlier. |onprem| can only manage databases that
  run MongoDB 6.0 or later.

.. important::

   - Deprecates support for automating, monitoring, and backing up
     MongoDB 6.0.

To learn which MongoDB versions each |onprem| version supports or
deprecates, and what deprecation means, see
:ref:`mongo-db-compatibility`.
