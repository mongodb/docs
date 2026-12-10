.. procedure::
   :style: normal

   .. step:: Connect to the deployment by using ``mongosh``.

      In your terminal, connect to your {+service+} cloud-hosted
      deployment from {+mongosh+}. For detailed instructions on
      how to connect, see :mongosh:`Connect to a Deployment
      </connect/>`.

   .. step:: Switch to the database that contains the collection for which you want to create the index.

      .. io-code-block::
         :copyable: true

         .. input::
            :language: shell

            use <database>

         .. output::
            :visible: false
            :language: shell

            switched to db <database>

   .. step:: Run the ``db.collection.createSearchIndex()`` method to create the index.

      .. io-code-block::
         :copyable: true

         .. input:: /includes/index/field-types/autoEmbed/code-snippets/shell/create-index-mongosh.js
            :language: javascript

         .. output::
            :visible: false

            default

      In the preceding index definition, replace ``<field-name>`` with
      the name of the field for which you want to automatically generate
      embeddings. For each option that lists values separated by pipes
      (``|``), choose one value and delete the others. For ``maxEdges``
      and ``numEdgeCandidates``, specify a value in the range shown.
      ``numDimensions``, ``maxEdges``, and ``numEdgeCandidates`` must be
      integers. To learn more about each option and its supported
      values, see :ref:`fts-autoembed-field-type-properties`.
