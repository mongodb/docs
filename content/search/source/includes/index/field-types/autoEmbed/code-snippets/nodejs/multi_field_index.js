import { MongoClient } from 'mongodb';

// connect to your Atlas deployment
const uri = "<connection-string>";

const client = new MongoClient(uri);

async function run() {
  try {
    // set namespace
    const database = client.db("sample_mflix");
    const collection = database.collection("movies");

    // define your MongoDB Search index
    const index = {
      name: "default",
      definition: {
        "mappings": {
          "dynamic": false,
          "fields": {
            "_id": { "type": "objectId" },
            "genres": { "type": "token" },
            "title": {
              "type": "autoEmbed",
              "model": "voyage-4-large",
              "modality": "text",
              "quantization": "scalar"
            },
            "plot": {
              "type": "autoEmbed",
              "model": "voyage-4",
              "modality": "text",
              "quantization": "scalar"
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
