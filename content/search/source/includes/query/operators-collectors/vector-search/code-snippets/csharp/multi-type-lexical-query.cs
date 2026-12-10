using MongoDB.Bson;
using MongoDB.Driver;

// connect to your Atlas deployment
var uri = "<connection-string>";
var client = new MongoClient(uri);

// set namespace
var database = client.GetDatabase("sample_mflix");
var collection = database.GetCollection<BsonDocument>("movies");

// define query
var search = new BsonDocument
{
    { "index", "<index-name>" },
    { "vectorSearch", new BsonDocument
        {
            { "path", "plot" },
            { "query", new BsonDocument { { "text", "crime, friendship, and redemption" } } },
            { "filter", new BsonDocument
                {
                    { "text", new BsonDocument
                        {
                            { "path", "plot" },
                            { "query", "reluctant hero" }
                        }
                    }
                }
            },
            { "numCandidates", 100 },
            { "limit", 10 }
        }
    }
};

var project = new BsonDocument
{
    { "_id", 0 },
    { "title", 1 },
    { "genres", 1 },
    { "plot", 1 }
};

var pipeline = new[]
{
    new BsonDocument("$search", search),
    new BsonDocument("$project", project)
};

// run query and print results
var results = collection.Aggregate<BsonDocument>(pipeline).ToList();
foreach (var document in results)
{
    Console.WriteLine(document.ToJson());
}
