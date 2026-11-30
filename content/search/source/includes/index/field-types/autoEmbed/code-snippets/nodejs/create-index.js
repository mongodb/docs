import { MongoClient } from 'mongodb';

// connect to your Atlas deployment
const uri = "<connection-string>";

const client = new MongoClient(uri);

async function run() {
  try {
    // set namespace
    const database = client.db("<database>");
    const collection = database.collection("<collection>");

    // define your MongoDB Search index
    const index = {
      name: "default",
      definition: {
        "mappings": {
          "dynamic": false,
          "fields": {
            "<field-name>": {
              "type": "autoEmbed",
              "modality": "text",
              "model": "voyage-4-lite | voyage-4 | voyage-4-large | voyage-code-4 | voyage-code-3",
              "numDimensions": 256 | 512 | 1024 | 2048,
              "similarity": "euclidean | cosine | dotProduct",
              "quantization": "float | scalar | binary | binaryNoRescore",
              "indexingMethod": "hnsw | flat",
              "hnswOptions": {
                "maxEdges": 16-64,
                "numEdgeCandidates": 100-3200
              }
            }
          }
        }
      }
    }

    // run the helper method
    const result = await collection.createSearchIndex(index);
    console.log("New index name: " + result);
  } finally {
    await client.close();
  }
}

run().catch(console.dir);
