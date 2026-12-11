
.. procedure::
   :style: normal

   .. step:: Verify the MongoDB |edition| installation.

      To confirm that the installation was successful, run ``mongod.exe``
      with the :option:`--version <mongod --version>` option:

      .. io-code-block::

         .. input::
            :language: bat

            "C:\path\to\mongod.exe" --version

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

      To start MongoDB, run the following command:

      .. code-block:: none

         "C:\path\to\mongod.exe" --config "C:\path\to\mongodb.cfg"

