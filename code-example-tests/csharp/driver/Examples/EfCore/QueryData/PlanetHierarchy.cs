// :replace-start: {
//   "terms": {
//     "DotNetEnv.Env.GetString(\"CONNECTION_STRING\")": "\"<connection string URI>\"",
//     "\"test_derived_types\"": "\"<database-name>\""
//   }
// }
namespace Examples.EfCore.QueryData;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.EntityFrameworkCore.Extensions;

// :snippet-start: derived-type-model
public class DwarfPlanet : Planet
{
    public int diameterKm { get; set; }
}
// :snippet-end:

// :snippet-start: derived-type-context
public class PlanetHierarchyDbContext : DbContext
{
    public DbSet<Planet> Planets { get; init; } = null!;

    public static PlanetHierarchyDbContext Create(IMongoDatabase database) =>
        new(new DbContextOptionsBuilder<PlanetHierarchyDbContext>()
            .UseMongoDB(database.Client, database.DatabaseNamespace.DatabaseName)
            .ConfigureWarnings(w => w.Ignore(CoreEventId.ManyServiceProvidersCreatedWarning))
            .Options);

    public PlanetHierarchyDbContext(DbContextOptions options)
        : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Planet>(p =>
        {
            p.ToCollection("planets");
            p.HasDiscriminator<string>("_t")
                .HasValue<Planet>("planet")
                .HasValue<DwarfPlanet>("dwarf");
        });
    }
}
// :snippet-end:

public class DerivedTypes
{
    private readonly PlanetHierarchyDbContext _db;

    public DerivedTypes(PlanetHierarchyDbContext db)
    {
        _db = db;
    }

    public static PlanetHierarchyDbContext CreateInstance()
    {
        // :snippet-start: derived-type-instance
        var client = new MongoClient(DotNetEnv.Env.GetString("CONNECTION_STRING"));
        var db = PlanetHierarchyDbContext.Create(client.GetDatabase("test_derived_types"));
        // :snippet-end:
        return db;
    }

    public List<DwarfPlanet> QueryDerivedType()
    {
        var db = _db;

        // :snippet-start: oftype-derived
        var dwarfPlanets = db.Planets.OfType<DwarfPlanet>().ToList();
        // :snippet-end:
        return dwarfPlanets;
    }
}
// :replace-end:
