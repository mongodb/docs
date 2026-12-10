using MongoDB.Bson;
using MongoDB.Driver;

// connect to your Atlas deployment
var uri = "<connection-string>";
var client = new MongoClient(uri);

// set namespace
var database = client.GetDatabase("sample_mflix");
var collection = database.GetCollection<BsonDocument>("movies");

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
                        { "_id", new BsonDocument { { "type", "objectId" } } },
                        { "genres", new BsonDocument { { "type", "token" } } },
                        { "title", new BsonDocument
                            {
                                { "type", "autoEmbed" },
                                { "model", "voyage-4-large" },
                                { "modality", "text" },
                                { "quantization", "scalar" }
                            }
                        },
                        { "plot", new BsonDocument
                            {
                                { "type", "autoEmbed" },
                                { "model", "voyage-4" },
                                { "modality", "text" },
                                { "quantization", "scalar" }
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
