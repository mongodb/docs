.. procedure::
   :style: normal

   .. step:: Install and import dependencies.

      a. Run the following command in your notebook to install the semantic kernel in your environment.

         ..
            NOTE: If you edit this Python code, also update the Jupyter Notebook
            at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/semantic-kernel.ipynb

         .. code-block:: python

            pip install --quiet --upgrade semantic-kernel openai motor

      #. Run the following code to import the required packages:

         ..
            NOTE: If you edit this Python code, also update the Jupyter Notebook
            at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/semantic-kernel.ipynb

         .. code-block:: python

            import semantic_kernel as sk
            from semantic_kernel.connectors.ai.open_ai import (OpenAIChatCompletion, OpenAITextEmbedding)
            from semantic_kernel.connectors.memory.mongodb_atlas import MongoDBAtlasMemoryStore
            from semantic_kernel.core_plugins.text_memory_plugin import TextMemoryPlugin
            from semantic_kernel.memory.semantic_text_memory import SemanticTextMemory
            from semantic_kernel.prompt_template.input_variable import InputVariable
            from semantic_kernel.prompt_template.prompt_template_config import PromptTemplateConfig
            from pymongo import MongoClient
            from pymongo.operations import SearchIndexModel

   .. step:: Provide environment variables.

      Set ``OPENAI_API_KEY`` and ``MONGODB_URI`` in your environment before
      starting the notebook. For any missing values, this cell prompts
      without displaying or saving them, including in Colab. Do not paste
      credentials into a notebook cell.
      
      ..
         NOTE: If you edit this Python code, also update the Jupyter Notebook
         at https://github.com/mongodb/docs-notebooks/blob/main/ai-integrations/semantic-kernel.ipynb

      .. code-block:: python

         import os
         from getpass import getpass

         for name in ("OPENAI_API_KEY", "MONGODB_URI"):
             if not os.environ.get(name):
                 os.environ[name] = getpass(f"Enter {name}: ")
         OPENAI_API_KEY = os.environ["OPENAI_API_KEY"]
         MONGODB_URI = os.environ["MONGODB_URI"]

      To find your MongoDB connection string, see :atlas:`Connect to an
      Atlas Cluster </connect-to-database-deployment/>`.
