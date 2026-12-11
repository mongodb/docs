
Open the command interpreter and use the Windows Installer
(``msiexec.exe``) to install MongoDB.

.. important::

   To install MongoDB with the Windows Installer, you must open the
   command interpreter as an :guilabel:`Administrator`.

The MongoDB ``.msi`` download supports the following installation
options:

.. list-table::
   :header-rows: 1
   :stub-columns: 1

   * - Option
     - Description
   * - ``INSTALLLOCATION``
     - Indicates the directory where you want to install MongoDB
       |edition|.
   * - ``SHOULD_INSTALL_COMPASS``
     - Indicates whether you want the Windows Installer to install
       :ref:`MongoDB Compass <compass-index>`. Set this option to
       ``"0"`` if you want to exclude Compass.

In addition to these options, you can choose whether to perform a
complete installation of all of the MongoDB |edition| binaries or to
only install the binaries in specific component sets.

.. tabs::

   .. tab:: Complete Installation
      :tabid: default

      To install MongoDB |edition| with :ref:`MongoDB Compass
      <compass-index>`, run the following command:

      .. code-block:: bat

         msiexec.exe /l*v mdbinstall.log  /qb /i mongodb-windows-x86_64-{+version+}-signed.msi

   .. tab:: Component Set Installation
      :tabid: comp

      Instead of a complete installation, you can use the ``.msi`` file
      to install specific component sets of MongoDB |edition|.

      .. list-table::
         :header-rows: 1
         :stub-columns: 1

         * - Component Set
           - Description

         * - ``ServerNoService``
           - Installs ``mongod.exe`` and doesn't configure the
             system to run it as a service.

         * - ``ServerService``
           - Installs ``mongod.exe`` and configures the system to run
             it as a service.

         * - ``Router``
           - Installs ``mongos.exe``.

         * - ``MonitoringTools``
           - Installs ``mongostat.exe`` and ``mongotop.exe``.

         * - ``ImportExportTools``
           - Installs ``mongodump.exe``, ``mongorestore.exe``,
             ``mongoexport.exe`` and ``mongoimport.exe``.

         * - ``MiscellaneousTools``
           - Installs ``mongodecrypt.exe``, ``mongokerberos.exe``, and ``mongoldap.exe``.

      To select which component sets you want to install, run the
      Windows Installer with the ``ADDLOCAL`` option and a
      comma-separated list of the component sets you want to install.

      For example, to install :binary:`mongod.exe` as a service and
      :binary:`mongos.exe` only, run the following
      command:

      .. code-block:: bat

         msiexec.exe /l*v mdbinstall.log  /qb /i mongodb-windows-x86_64-{+version+}-signed.msi ^
            ADDLOCAL="ServerService,Router" ^
            SHOULD_INSTALL_COMPASS="0"

