Use :guilabel:`Service Configuration` to set whether the installer
configures Windows to run MongoDB as a service:

.. tabs::

   .. tab:: Network Service
      :tabid: net-service

      You can set the installer to configure Windows to run MongoDB as a
      service with the Network Service user, which is a built-in Windows
      user account. This is the default configuration when you install
      MongoDB as a service.

      To configure MongoDB to run under the Network Service user,
      use the following settings:

      a. Select :guilabel:`Install MongoD as a Service`.

      #. Select :guilabel:`Run the service as Network Service user` (Default)

      When the installation completes, Windows starts the MongoDB
      service.

   .. tab:: Local/Domain Service
      :tabid: local

      You can set the installer to configure Windows to run MongoDB as a
      service with a local or domain user.

      To configure the service, use the following settings:

      a. Select :guilabel:`Install MongoD as a Service`.

      #. Select :guilabel:`Run the service as a local or domain user`.

      #. Configure the service:

         .. list-table::
            :header-rows: 1
            :stub-columns: 1
            :widths: 25 75

            * - Option
              - Description

            * - :guilabel:`Account Domain`
              - Specify the service domain for an existing domain user.
                If you are setting the service to run as the local user,
                set this to a period (``.``).

            * - :guilabel:`Account Name`
              - Specify the user name.

            * - :guilabel:`Account Password`
              - Specify the user password.

            * - :guilabel:`Service Name`
              - Specify the service name. The default name is ``MongoDB``.
                If you have already registered a service with that name,
                you must choose a different name.

            * - :guilabel:`Data Directory`
              - Specify the data directory, which corresponds to the
                :option:`--dbpath <mongod --dbpath>` option.

                If the directory doesn't exist, the installer creates it
                and sets its directory access to the service user.

            * - :guilabel:`Log Directory`
              - Specify the directory you want MongoDB to use for its
                log files, which corresponds to the :option:`--logpath
                <mongod --logpath>` option.

                If the directory doesn't exist, the installer creates it
                and sets its directory access to the service user.

      When the installation completes, Windows starts the MongoDB
      service.

   .. tab:: Manual Process
      :tabid: manual

      If you choose not to configure MongoDB as a Windows service,
      uncheck the :guilabel:`Install MongoD as a Service`.

