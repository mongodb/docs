.. procedure::
   :style: normal

   .. step:: Set up your Java project with the MongoDB Java driver.

      .. include:: /includes/index/shared/code-snippets/add-java-dependency.rst

      For more detailed installation instructions and version
      compatibility, see the :driver:`MongoDB Java Driver documentation
      </java/sync/current/get-started/>`.

   .. step:: Define the index.

      In your project's base package directory, create a
      ``CreateIndex.java`` file and copy and paste the following code
      into this file.

      .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/java/CreateIndex.java
         :language: java
         :category: syntax example
         :caption: CreateIndex.java
         :linenos:
         :copyable: true

      In the preceding code, replace ``<field-name>`` with the name of
      the field for which you want to automatically generate embeddings.
      For each option that lists values separated by pipes (``|``),
      choose one value and delete the others. For ``maxEdges`` and
      ``numEdgeCandidates``, specify a value in the range shown.
      ``numDimensions``, ``maxEdges``, and ``numEdgeCandidates`` must be
      integers. To learn more about each option and its supported
      values, see :ref:`fts-autoembed-field-type-properties`.

      .. include:: /includes/index/shared/facts/find-connection-string.rst

   .. step:: Compile and run the file to create the index.

      Compile and run your application in your IDE or your shell.

      .. io-code-block::
         :copyable: true

         .. input::
            :language: shell
            :category: usage example

            javac CreateIndex.java
            java CreateIndex

         .. output::
            :visible: false

            New index name: default
