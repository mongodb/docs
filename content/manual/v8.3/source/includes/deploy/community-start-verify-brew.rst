.. procedure::
   :style: normal

   .. step:: Verify the MongoDB |edition| installation.

      To confirm that the installation was successful, run ``mongod``
      with the :option:`--version <mongod --version>` option:

      .. io-code-block::

         .. input::
            :language: bash

            mongod --version

         .. output::
            :language: none

            db version {+release+}
            Build Info: {
                "version": "{+release+}",
                "gitVersion": "<git-hash>",
                "modules": [
                    "community"
                ],
                "allocator": "system",
                "javascriptEngine": "mozjs-wasm",
                "environment": {
                    "distarch": "<arch>",
                    "target_arch": "<arch>"
                }
            }

   .. step:: Start MongoDB |edition|.

      To start the MongoDB service, use the ``brew services`` command:

      .. code-block:: bash

         brew services start mongodb-community@{+version+}

      This also configures Homebrew to start the MongoDB service at
      login.

   .. step:: Verify that MongoDB |edition| is running.

      To verify that the MongoDB service is running, check its status
      with the ``brew services`` command:

      .. io-code-block::

         .. input::
            :language: bash

            brew services info mongodb-community@{+version+}

         .. output::
            :language: none

            mongodb-community (sh.brew.mongodb-community)
            Running: true
            Loaded: true
            Schedulable: false
            User: user.name
            PID: 1845

For more information on managing MongoDB through Homebrew services,
see :ref:`manual-run-mongodb-brew`.

