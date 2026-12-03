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
