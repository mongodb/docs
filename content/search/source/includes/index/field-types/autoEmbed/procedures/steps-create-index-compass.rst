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

         In the preceding index definition, replace  ``<field-name>`` with 
         the name of the field for which you want to automatically generate 
         embeddings. ``numDimensions``, ``maxEdges``, and
         ``numEdgeCandidates`` must be integers.

      #. Click :guilabel:`Create Search Index`.
