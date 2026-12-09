.. procedure::
   :style: normal

   .. step:: Install and import dependencies.

      Run the following command:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/langchain.ipynb

      .. code-block:: python

         pip install --quiet --upgrade langchain langchain-community langchain-core langchain-mongodb langchain-voyageai langchain-openai langchain-text-splitters pymongo pypdf

      Then, run the following code to import the required packages:

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/langchain.ipynb

      .. code-block:: python

         import os, pymongo, pprint
         from langchain_community.document_loaders import PyPDFLoader
         from langchain_core.output_parsers import StrOutputParser
         from langchain_core.runnables import RunnablePassthrough
         from langchain_mongodb import MongoDBAtlasVectorSearch
         from langchain_voyageai import VoyageAIEmbeddings
         from langchain_openai import ChatOpenAI
         from langchain.prompts import PromptTemplate
         from langchain_text_splitters import RecursiveCharacterTextSplitter
         from pymongo import MongoClient
         from pymongo.operations import SearchIndexModel

   .. step:: Provide environment variables.

      Set ``VOYAGE_API_KEY``, ``OPENAI_API_KEY``, and ``MONGODB_URI`` in your
      environment before starting the notebook. For any missing values,
      this cell prompts without displaying or saving them, including in
      Colab. Do not paste credentials into a notebook cell.

      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/langchain.ipynb

      .. code-block:: python

         from getpass import getpass

         for name in ("VOYAGE_API_KEY", "OPENAI_API_KEY", "MONGODB_URI"):
             if not os.environ.get(name):
                 os.environ[name] = getpass(f"Enter {name}: ")
         MONGODB_URI = os.environ["MONGODB_URI"]

      To find your MongoDB connection string, see :atlas:`Connect to an
      Atlas Cluster </connect-to-database-deployment/>`.
