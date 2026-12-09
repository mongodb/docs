.. procedure::
   :style: normal

   .. step:: Install and import dependencies.

      Run the following command in your notebook:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/langchain-hybrid-search.ipynb

      .. code-block:: python

         pip install --quiet --upgrade langchain langchain-community langchain-core langchain-mongodb langchain-voyageai langchain-openai pymongo pypdf

   .. step:: Provide environment variables.

      Set ``VOYAGE_API_KEY``, ``OPENAI_API_KEY``, and ``MONGODB_URI`` in your
      environment before starting the notebook. For any missing values,
      this cell prompts without displaying or saving them, including in
      Colab. Do not paste credentials into a notebook cell.
      
      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/langchain-hybrid-search.ipynb

      .. code-block:: python

         import os
         from getpass import getpass

         for name in ("VOYAGE_API_KEY", "OPENAI_API_KEY", "MONGODB_URI"):
             if not os.environ.get(name):
                 os.environ[name] = getpass(f"Enter {name}: ")
         MONGODB_URI = os.environ["MONGODB_URI"]

      To find your MongoDB connection string, see :atlas:`Connect to an
      Atlas Cluster </connect-to-database-deployment/>`.
