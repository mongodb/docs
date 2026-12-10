.. procedure::
   :style: normal

   .. step:: Set up the Python project.

      .. literalinclude:: /includes/index/shared/code-snippets/initialize-project-python.sh
         :language: shell
         :copyable: true

      For detailed installation instructions, see
      :ref:`MongoDB Python Driver (PyMongo) <pymongo-get-started-download-and-install>`.

   .. step:: Define the index.

      Create a ``create_index.py`` file in your project directory,
      and copy and paste the following code into the file.

      .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/python/create_index.py
         :caption: create_index.py
         :language: python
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

            python create_index.py

         .. output::
            :visible: false

            New index name: default
