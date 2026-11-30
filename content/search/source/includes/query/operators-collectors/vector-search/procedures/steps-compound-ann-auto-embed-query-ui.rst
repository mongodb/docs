.. procedure:: 
   :style: normal 

   .. step:: Navigate to the :guilabel:`Search & Vector Search` page in the {+atlas-ui+}.

   .. step:: Run the following query in the {+atlas-ui+}.

      a. Click the :guilabel:`Query` button to the right of the index to 
         query.
      #. Click :guilabel:`Edit Query` to view a default query syntax 
         sample in |json| format.
      #. Copy and paste the following query into the :guilabel:`Query Editor`, 
         and then click the :guilabel:`Search` button in the 
         :guilabel:`Query Editor`.

         .. tabs:: 
            :hidden: true

            .. tab:: Lexical Filter
               :tabid: simple

               .. io-code-block:: 
                  :copyable: true
                  
                  .. input:: /includes/query/operators-collectors/vector-search/code-snippets/atlas-ui/multi-type-lexical-query-atlas-ui.json
                     :language: json
                     :linenos:

                  .. output:: /includes/query/operators-collectors/vector-search/code-snippets/output/multi-type-lexical-query-atlas-ui-output.js
                     :language: javascript
                     :visible: false

            .. tab:: Metadata Filter
               :tabid: compound

               .. io-code-block:: 
                  :copyable: true
                  
                  .. input:: /includes/query/operators-collectors/vector-search/code-snippets/atlas-ui/compound-ann-auto-embed-query-atlas-ui.json
                     :language: javascript
                     :linenos:

                  .. output:: /includes/query/operators-collectors/vector-search/code-snippets/output/compound-ann-auto-embed-query-atlas-ui.js
                     :language: javascript
                     :visible: false