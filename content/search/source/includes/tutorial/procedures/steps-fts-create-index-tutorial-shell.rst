.. procedure:: 
   :style: normal
   
   .. step:: Connect to the cluster using {+mongosh+}.

      Open {+mongosh+} in a terminal window and connect to your |service|
      cluster. For detailed instructions on connecting, see
      :ref:`Connect via mongosh <connect-mongo-shell>`.

   .. step:: Switch to the database that contains the collection for which you want to create the index. 

      .. example:: 

         .. io-code-block:: 
            :copyable: true 

            .. input:: 
               :language: shell
               
               use sample_mflix 

            .. output:: 
               :language: shell 

               switched to db sample_mflix

   .. step:: Run the :method:`db.collection.createSearchIndex()` method to create the index.

      .. io-code-block::
         :copyable: true

         .. input:: /code-examples/tested/command-line/mongosh/search/quick_start/create-index.snippet.create-index.js
            :language: javascript
            :category: usage example

         .. output::

            default
