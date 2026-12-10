using MongoDB.Bson;
using MongoDB.Driver;

// connect to your Atlas deployment
var uri = "<connection-string>";
var client = new MongoClient(uri);

// set namespace
var database = client.GetDatabase("<database>");
var collection = database.GetCollection<BsonDocument>("<collection>");

// define your MongoDB Search index
var index = new CreateSearchIndexModel(
    "default",
    new BsonDocument
    {
        { "mappings", new BsonDocument
            {
                { "dynamic", false },
                { "fields", new BsonDocument
                    {
                        { "<field-name>", new BsonDocument
                            {
                                { "type", "autoEmbed" },
                                { "modality", "text" },
                                { "model", "voyage-4-lite | voyage-4 | voyage-4-large | voyage-code-4 | voyage-code-3" },
                                { "numDimensions", 256 | 512 | 1024 | 2048 },
                                { "similarity", "euclidean | cosine | dotProduct" },
                                { "quantization", "float | scalar | binary | binaryNoRescore" },
                                { "indexingMethod", "hnsw | flat" },
                                { "hnswOptions", new BsonDocument
                                    {
                                        { "maxEdges", 16-64 },
                                        { "numEdgeCandidates", 100-3200 }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    });

// create the index
var result = collection.SearchIndexes.CreateOne(index);
Console.WriteLine($"New index name: {result}");
