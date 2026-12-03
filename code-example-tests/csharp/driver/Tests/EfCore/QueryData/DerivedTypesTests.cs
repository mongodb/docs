namespace Tests.EfCore.QueryData;

using Examples.EfCore.QueryData;
using MongoDB.Bson;
using MongoDB.Driver;
using Utilities.Comparison;

[TestFixture]
public class DerivedTypesTests
{
    private IMongoClient _client = null!;
    private IMongoDatabase _database = null!;
    private const string DbName = "test_derived_types";

    [SetUp]
    public void SetUp()
    {
        var connectionString = DotNetEnv.Env.GetString("CONNECTION_STRING");
        _client = new MongoClient(connectionString);
        _database = _client.GetDatabase(DbName);
        _client.DropDatabase(DbName);

        _database.GetCollection<BsonDocument>("planets").InsertMany(
        [
            new BsonDocument
            {
                { "_id", ObjectId.GenerateNewId() }, { "name", "Earth" },
                { "orderFromSun", 3 }, { "hasRings", false }, { "_t", "planet" }
            },
            new BsonDocument
            {
                { "_id", ObjectId.GenerateNewId() }, { "name", "Pluto" },
                { "orderFromSun", 9 }, { "hasRings", false }, { "_t", "dwarf" },
                { "diameterKm", 2377 }
            }
        ]);
    }

    [TearDown]
    public void TearDown()
    {
        _client.DropDatabase(DbName);
        _client.Dispose();
    }

    [Test]
    [Description("Queries a derived entity type by using OfType().")]
    public void TestQueryDerivedType()
    {
        var db = PlanetHierarchyDbContext.Create(_database);
        var result = new DerivedTypes(db).QueryDerivedType();

        Expect.That(string.Join(",", result.Select(p => $"{p.name}:{p.diameterKm}"))).ShouldMatch("Pluto:2377");
    }
}
