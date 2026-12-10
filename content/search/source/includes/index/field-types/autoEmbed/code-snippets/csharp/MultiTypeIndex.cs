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
                        { "genres", new BsonDocument { { "type", "token" } } },
                        { "plot", new BsonArray
                            {
                                new BsonDocument { { "type", "string" } },
                                new BsonDocument
                                {
                                    { "type", "autoEmbed" },
                                    { "model", "voyage-4" },
                                    { "modality", "text" }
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
