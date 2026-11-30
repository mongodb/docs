
Use this tutorial to install MongoDB {+version+} Community Edition on
macOS using the Homebrew package manager.

.. include:: /includes/deploy/about-base.rst

.. _brew-installs-dbtools:

Database Tools
~~~~~~~~~~~~~~

Installing MongoDB through Homebrew also installs the
:dbtools:`MongoDB Database Tools </>`.

Once you have installed the MongoDB Server, the Database Tools are
available directly from the command line in your macOS Terminal
application. See the
:dbtools:`MongoDB Database Tools Documentation</>` for usage
information for each of the Database Tools.

.. _troubleshooting-checksumerror:

Troubleshooting ChecksumMismatchError
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

If you have previously installed an older version of the formula,
you may encounter a ``ChecksumMismatchError`` resembling the following:

.. code-block:: bash
   :copyable: false

   Error: An exception occurred within a child process:

     ChecksumMismatchError: SHA256 mismatch

   Expected: c7214ee7bda3cf9566e8776a8978706d9827c1b09017e17b66a5a4e0c0731e1f

     Actual: 6aa2e0c348e8abeec7931dced1f85d4bb161ef209c6af317fe530ea11bbac8f0

    Archive: /Users/user.name/Library/Caches/Homebrew/downloads/a6696157a9852f392ec6323b4bb697b86312f0c345d390111bd51bb1cbd7e219--mongodb-macos-x86_64-{+release+}.tgz

   To retry an incomplete download, remove the file above.

To fix:

#. Remove the downloaded :file:`.tgz` archive.

   .. code-block:: bash

      rm ~/Library/Caches/Homebrew/downloads/*--mongodb-macos-*-{+release+}.tgz

#. Retap the formula.

   .. code-block:: bash

      brew untap mongodb/brew && brew tap mongodb/brew 

#. Retry the install.

   .. code-block:: bash

      brew install mongodb-community@{+version+}

