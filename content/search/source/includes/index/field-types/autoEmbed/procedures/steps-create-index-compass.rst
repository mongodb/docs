.. procedure::
   :style: normal

   .. step:: Connect to your cluster using |compass|.

      Open {+Compass+} and connect to your cluster. For
      detailed instructions, see :ref:`atlas-connect-via-compass`.

   .. step:: Specify the database and collection.

      On the :guilabel:`Database` screen, click the name of the
      database, then click the name of the collection.

   .. step:: Create the |fts| index.

      a. Click the :guilabel:`Indexes` tab, then select
         :guilabel:`Search Indexes`.

      #. Click :guilabel:`Create Atlas Search Index` to open the
         index creation dialog box.

      #. Specify a name for the index.

         .. include:: /includes/shared/facts/fact-default-index-name.rst

      #. Specify the |json| |fts| index definition.

         .. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/json/index-definition-compass.json
            :copyable: true
            :language: json
            :linenos:

         In the preceding index definition, replace ``<field-name>``
         with the name of the field for which you want to automatically
         generate embeddings. For each option that lists values
         separated by pipes (``|``), choose one value and delete the
         others. For ``maxEdges`` and ``numEdgeCandidates``, specify a
         value in the range shown. ``numDimensions``, ``maxEdges``, and
         ``numEdgeCandidates`` must be integers. To learn more about
         each option and its supported values, see
         :ref:`fts-autoembed-field-type-properties`.

      #. Click :guilabel:`Create Search Index`.
