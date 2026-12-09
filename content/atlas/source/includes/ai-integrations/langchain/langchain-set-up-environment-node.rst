.. procedure:: 
   :style: normal 

   .. step:: Initialize your Node.js project.

      Run the following commands in your terminal 
      to create a new directory named ``langchain-mongodb`` and
      initialize your project:

      .. code-block::

         mkdir langchain-mongodb
         cd langchain-mongodb
         npm init -y

   .. step:: Install and import dependencies.

      Run the following command:

      .. code-block::

          npm install langchain@latest @langchain/community@latest @langchain/core@latest @langchain/mongodb@latest @langchain/openai@latest @langchain/textsplitters@latest pdf-parse@1 --legacy-peer-deps

   .. include:: /includes/avs/shared/steps-avs-nodejs-config-modules.rst

   .. step:: Set environment variables outside the source code.

      In your terminal, set these variables before you run the application.
      Replace the placeholders with your API keys and MongoDB connection
      string. Do not put real credentials in the JavaScript file:

      .. code-block:: shell

         export VOYAGEAI_API_KEY="<voyage-api-key>"
         export OPENAI_API_KEY="<openai-api-key>"
         export MONGODB_URI="<connection-string>"

      .. include:: /includes/search-shared/find-connection-string.rst

   .. step:: Create a file named ``get-started.js`` and paste the following code.

      In your project, create a file named ``get-started.js``, and then copy and paste 
      the following code into the file. You will add code to this file throughout 
      the tutorial.
      
      This initial code snippet imports the required packages, reads
      your environment variables, and connects to your MongoDB cluster.

      .. code-block:: javascript

         import { MongoClient } from "mongodb";
         import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";
         import { ChatOpenAI } from "@langchain/openai";
         import { VoyageEmbeddings } from "@langchain/community/embeddings/voyage";
         import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
         import { PromptTemplate } from "@langchain/core/prompts";
         import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
         import { RunnableSequence, RunnablePassthrough } from "@langchain/core/runnables";
         import { StringOutputParser } from "@langchain/core/output_parsers";
         import * as fs from 'fs';

         const client = new MongoClient(process.env.MONGODB_URI);
         const formatDocumentsAsString = (docs) => docs.map(d => d.pageContent).join("\n\n");
