
MongoDB needs a directory to store your data. By default, it uses
``C:\data\db``, but you can specify a different location using the
:setting:`storage.dbPath` setting. When you install from a zip file, you
must create this directory.

To create the default data directory, in the Windows Command Prompt run
the following command:

.. code-block:: bat

   mkdir C:\data\db

If you specified a log path in the configuration file, you must
also create the log directory, for example:

.. code-block:: bat

   mkdir C:\log\mongodb

