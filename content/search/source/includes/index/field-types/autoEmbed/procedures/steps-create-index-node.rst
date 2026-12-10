.. procedure::
   :style: normal

   .. step:: Initialize your Node.js project.

      .. literalinclude:: /includes/index/shared/code-snippets/initialize-project-node.sh
         :language: shell
         :copyable: true

      For detailed installation instructions, see the
      :driver:`MongoDB Node Driver documentation </node/current>`.

   .. step:: Define the index.

      Create a ``create-index.js`` file in your project directory,
      and copy and paste the following code into the file.

      .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/nodejs/create-index.js
         :caption: create-index.js
         :language: javascript
         :copyable:
         :linenos:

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

      .. io-code-block::
         :copyable: true

         .. input::
            :language: shell

            node create-index.js

         .. output::
            :visible: false

            New index name: default
