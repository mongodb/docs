
.. procedure::
   :style: normal

   .. step:: Add the MongoDB tap.

      The official MongoDB Community packages are available in Homebrew
      through a dedicated tap. To add the MongoDB tap, run the following
      command:

      .. code-block:: bash

         brew tap mongodb/brew

   .. step:: Mark the tap as trusted.

      Starting in Homebrew 6.0.0, the ``brew`` command only installs
      packages from third-party taps that you explicitly mark as trusted.
      To mark the official MongoDB tap as trusted, run the following
      command:

      .. code-block:: bash

         brew trust mongodb-brew

   .. step:: Update Homebrew.

      To update Homebrew and all existing formulae, run the following
      command:

      .. code-block:: bash

         brew update

   .. step:: Install MongoDB Community.

      .. tabs::

         .. tab:: Latest Release
            :tabid: latest

            To install the latest release of MongoDB Community, run the
            following command:

            .. code-block:: bash

               brew install mongodb-community

         .. tab:: Specific Release
            :tabid: specific

            To install a specific release of MongoDB Community, run the
            following command:

            .. code-block:: bash

               brew install mongodb-community@{+version+}

