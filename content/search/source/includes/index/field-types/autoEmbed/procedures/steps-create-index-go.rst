.. procedure::
   :style: normal

   .. step:: Set up the Go project.

      In your terminal, navigate to where you want to create your
      application, then run the following command to create a directory
      called ``atlas-search-project`` and initialize your project in
      that directory:

      .. literalinclude:: /includes/index/shared/code-snippets/initialize-project-go.sh
         :language: shell
         :category: usage example
         :copyable: true

      For detailed installation instructions, see the
      :ref:`MongoDB Go Driver documentation <go-get-started>`.

   .. step:: Define the index.

      Create a ``create_index.go`` file in your project directory,
      and copy and paste the following code into the file.

      .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/go/create_index.go
         :language: go
         :category: syntax example
         :caption: create_index.go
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

   .. step:: Create the index.

      In your project directory, run the following command:

      .. io-code-block::
         :copyable: true

         .. input::
            :language: shell
            :category: usage example

            go run create_index.go

         .. output::
            :language: none
            :visible: false

            New index name: default
