.. procedure::
   :style: normal

   .. step:: Install and import dependencies.

      Run the following command:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/llamaindex.ipynb

      .. code-block:: python

         pip install --quiet --upgrade llama-index llama-index-vector-stores-mongodb llama-index-llms-openai llama-index-embeddings-voyageai pymongo atlas-local-lib-py

      Then, run the following code to import the required packages:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/llamaindex.ipynb

      .. code-block:: python

         import os, pymongo, pprint
         from pymongo.operations import SearchIndexModel
         from llama_index.core import SimpleDirectoryReader, VectorStoreIndex, StorageContext
         from llama_index.core.settings import Settings
         from llama_index.core.retrievers import VectorIndexRetriever
         from llama_index.core.vector_stores import MetadataFilter, MetadataFilters, ExactMatchFilter, FilterOperator
         from llama_index.core.query_engine import RetrieverQueryEngine
         from llama_index.embeddings.voyageai import VoyageEmbedding
         from llama_index.llms.openai import OpenAI
         from llama_index.vector_stores.mongodb import MongoDBAtlasVectorSearch
                           
   .. step:: Provide environment variables and connection string.

      Set ``OPENAI_API_KEY`` and ``VOYAGEAI_API_KEY`` in your environment
      before starting the notebook. For missing values, the following cell
      prompts without displaying or saving them, including in Colab. Do not
      paste API keys into a notebook cell.

      .. code-block:: python

         from getpass import getpass

         for name in ("OPENAI_API_KEY", "VOYAGEAI_API_KEY"):
             if not os.environ.get(name):
                 os.environ[name] = getpass(f"Enter {name}: ")

      For your MongoDB connection, choose one of the following options:

      **Option 1: Local Deployment (Recommended for Testing)**

      Use ``atlas-local-lib-py`` to create or reuse a local deployment
      and retrieve the connection string programmatically:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/llamaindex.ipynb

      .. code-block:: python

         from atlas_local import LocalDeployment

         # Create or reuse a local Atlas deployment
         deployment = LocalDeployment.get_or_create(
             name="llamaindex-local-deployment"
         )
         MONGODB_URI = deployment.connection_string()

      **Option 2: Cloud Cluster**

      Set ``MONGODB_URI`` in your environment before starting the notebook,
      or enter the connection string when prompted:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/llamaindex.ipynb

      .. code-block:: python

         if not os.environ.get("MONGODB_URI"):
             os.environ["MONGODB_URI"] = getpass("Enter MONGODB_URI: ")
         MONGODB_URI = os.environ["MONGODB_URI"]

      To find your MongoDB connection string, see :atlas:`Connect to an
      Atlas Cluster </connect-to-database-deployment/>`.
            
   .. step:: Configure LlamaIndex settings.

      Run the following code to configure settings that are specific
      to LlamaIndex. These settings specify the following:

      - ``voyage-3-large`` as the embedding model used by your application 
        to generate vector embeddings from your data.	     
      - OpenAI as the LLM used by your application to answer questions on your data.
      - `Chunk size and overlap
        <https://docs.llamaindex.ai/en/stable/optimizing/basic_strategies/basic_strategies/#chunk-sizes>`__
        to customize how LlamaIndex partitions your data for storage.

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/llamaindex.ipynb

      .. code-block:: python

         from llama_index.embeddings.voyageai import VoyageEmbedding
	 
         embed_model= VoyageEmbedding(
           voyage_api_key = os.environ["VOYAGEAI_API_KEY"],
           model_name = "voyage-3-large",
         )
		      
         Settings.llm = OpenAI()
	        Settings.embed_model = embed_model
         Settings.chunk_size = 100
         Settings.chunk_overlap = 10
