import { MongoClient } from "mongodb";

async function main() {
  // Replace the placeholder with your connection string
  const uri = "<connection-string>";
  const client = new MongoClient(uri);

  try {
    await client.connect();
    const database = client.db("sample_mflix");
    const movies = database.collection("movies");

    const query = [
        {
            "$search": {
            "index": "<index-name>",
            "vectorSearch": {
                "path": "plot",
                "query": {
                    "text": "crime, friendship, and redemption"
                },
                "filter": {
                "compound": {
                    "must": [{
                    "equals": {
                        "path": "genres",
                        "value": "Drama"
                    }
                    }],
                    "mustNot": [{
                    "equals": {
                        "path": "genres",
                        "value": "Comedy"
                    }
                    }]
                }
                },
                "numCandidates": 100,
                "limit": 10
            }
            }
        },
        {
            "$project": {
            "_id": 0,
            "title": 1,
            "genres": 1,
            "plot": 1
            }
        }
    ];

    const cursor = movies.aggregate(query);
    await cursor.forEach(doc => console.log(doc));
  } finally {
    await client.close();
  }
}

main().catch(console.error);