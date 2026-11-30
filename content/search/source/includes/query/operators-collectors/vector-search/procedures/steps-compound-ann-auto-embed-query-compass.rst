.. procedure:: 
   :style: normal 

   .. step:: Connect to your cluster in |compass|.
      
      Open |compass| and connect to your cluster. For 
      detailed instructions on connecting, see 
      :ref:`atlas-connect-via-compass`.

   .. step:: Use the ``movies`` collection in the ``sample_mflix`` database.

      On the :guilabel:`Database` screen, click the ``sample_mflix``
      database, then click the ``movies`` collection.

   .. step:: Run the following query in |compass|.

      .. tabs:: 
         :hidden: true

         .. tab:: Lexical Filter
            :tabid: simple

            .. io-code-block:: 
               :copyable: true
               
               .. input:: /includes/query/operators-collectors/vector-search/code-snippets/compass/multi-type-lexical-query-compass.json
                  :language: json
                  :linenos:

               .. output:: /includes/query/operators-collectors/vector-search/code-snippets/output/multi-type-lexical-query-compass-output.js
                  :language: javascript
                  :visible: false

         .. tab:: Metadata Filter
            :tabid: compound

            .. io-code-block:: 
               :copyable: true
               
               .. input:: /includes/query/operators-collectors/vector-search/code-snippets/compass/compound-ann-auto-embed-query-compass.json
                  :language: javascript
                  :linenos:

               .. output:: /includes/query/operators-collectors/vector-search/code-snippets/output/compound-ann-auto-embed-query-compass-output.js
                  :language: javascript
                  :visible: false