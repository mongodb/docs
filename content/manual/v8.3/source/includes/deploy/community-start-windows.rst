
.. procedure::
   :style: normal

   .. step:: Verify the MongoDB |edition| installation.

      To confirm that the installation was successful, run ``mongod.exe``
      with the :option:`--version <mongod --version>` option:

      .. io-code-block::

         .. input::
            :language: bat

            "C:\Program Files\MongoDB\Server\{+version+}\bin\mongod.exe" --version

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

   .. step:: Start MongoDB.

      To start MongoDB, use one of the following methods:

      .. tabs::

         .. tab:: net Command
            :tabid: prompt

            .. code-block:: none

               net start MongoDB

         .. tab:: Services Console
            :tabid: console

            Right-click the MongoDB service in the Services console and select
            the operation you want to perform.

         .. tab:: Manual
            :tabid: manual

            .. code-block:: none

               "C:\Program Files\MongoDB\Server\{+version+}\bin\mongod.exe" ^
                     --config "C:\path\to\mongodb.cfg"

