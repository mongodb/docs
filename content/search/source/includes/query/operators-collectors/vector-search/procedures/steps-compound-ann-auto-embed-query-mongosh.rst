.. procedure::
   :style: normal

   .. step:: Connect to your cluster and switch to the database that contains the collection.

      .. code-block:: javascript

         use sample_mflix

   .. step:: Run the following query in your terminal.

      .. tabs:: 
         :hidden: true

         .. tab:: Lexical Filter
            :tabid: simple

            .. io-code-block:: 
               :copyable: true
               
               .. input:: /includes/query/operators-collectors/vector-search/code-snippets/mongosh/multi-type-lexical-query-mongosh.js
                  :language: javascript
                  :linenos:

               .. output:: /includes/query/operators-collectors/vector-search/code-snippets/output/multi-type-lexical-query-mongosh-output.js
                  :language: javascript
                  :visible: false

         .. tab:: Metadata Filter
            :tabid: compound

            .. io-code-block:: 
               :copyable: true
               
               .. input:: /includes/query/operators-collectors/vector-search/code-snippets/mongosh/compound-ann-auto-embed-query-mongosh.js
                  :language: javascript
                  :linenos:

               .. output:: /includes/query/operators-collectors/vector-search/code-snippets/output/compound-ann-auto-embed-query-mongosh-output.js
                  :language: javascript
                  :visible: false