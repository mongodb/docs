namespace Tests.EfCore.Relationships;

using Examples.EfCore.Relationships;
using MongoDB.Bson;
using MongoDB.Driver;
using Utilities.Comparison;

[TestFixture]
public class RelationshipQueriesTests
{
    private IMongoClient _client = null!;
    private IMongoDatabase _database = null!;
    private const string DbName = "test_relationship_queries";

    [SetUp]
    public void SetUp()
    {
        var connectionString = DotNetEnv.Env.GetString("CONNECTION_STRING");
        _client = new MongoClient(connectionString);
        _database = _client.GetDatabase(DbName);
        _client.DropDatabase(DbName);

        var blog1 = ObjectId.GenerateNewId();
        var blog2 = ObjectId.GenerateNewId();

        _database.GetCollection<BsonDocument>("blogs").InsertMany(
        [
            new BsonDocument { { "_id", blog1 }, { "name", "Blog 1" } },
            new BsonDocument { { "_id", blog2 }, { "name", "Blog 2" } }
        ]);

        _database.GetCollection<BsonDocument>("posts").InsertMany(
        [
            new BsonDocument { { "_id", ObjectId.GenerateNewId() }, { "title", "Post 1" }, { "blogId", blog1 } },
            new BsonDocument { { "_id", ObjectId.GenerateNewId() }, { "title", "Post 2" }, { "blogId", blog2 } },
            new BsonDocument
            {
                { "_id", ObjectId.GenerateNewId() }, { "title", "Post 3" },
                { "blogId", ObjectId.GenerateNewId() }
            }
        ]);
    }

    [TearDown]
    public void TearDown()
    {
        _client.DropDatabase(DbName);
        _client.Dispose();
    }

    private RelationshipQueries CreateExample()
        => new(RelationshipDbContext.Create(_database));

    [Test]
    [Description("Loads a related collection by using Include().")]
    public void TestIncludeRelated()
    {
        var result = CreateExample().IncludeRelated();
        var summary = string.Join(",", result.OrderBy(p => p.title).Select(p => $"{p.title}:{p.blog.name}"));

        Expect.That(summary).ShouldMatch("Post 1:Blog 1,Post 2:Blog 2");
    }

    [Test]
    [Description("Performs a left outer join by using LeftJoin().")]
    public void TestLeftJoinBlogs()
    {
        var result = CreateExample().LeftJoinBlogs();
        Expect.That(string.Join(",", result)).ShouldMatch("Post 1: Blog 1,Post 2: Blog 2,Post 3: none");
    }

    [Test]
    [Description("Runs separate queries for related data.")]
    public void TestSeparateQueries()
    {
        var result = CreateExample().SeparateQueries();
        Expect.That(result).ShouldMatch("Post 1: Blog 1");
    }

    [Test]
    [Description("Handles a missing source document without throwing.")]
    public void TestSeparateQueriesMissingPost()
    {
        _database.GetCollection<BsonDocument>("posts").DeleteMany(new BsonDocument());

        var result = CreateExample().SeparateQueries();
        Expect.That(result).ShouldMatch("Post 1 not found");
    }
}
