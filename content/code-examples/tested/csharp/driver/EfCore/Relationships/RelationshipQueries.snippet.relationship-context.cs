public class RelationshipDbContext : DbContext
{
    public DbSet<Blog> Blogs { get; init; } = null!;
    public DbSet<Post> Posts { get; init; } = null!;

    public static RelationshipDbContext Create(IMongoDatabase database) =>
        new(new DbContextOptionsBuilder<RelationshipDbContext>()
            .UseMongoDB(database.Client, database.DatabaseNamespace.DatabaseName)
            .ConfigureWarnings(w => w.Ignore(CoreEventId.ManyServiceProvidersCreatedWarning))
            .Options);

    public RelationshipDbContext(DbContextOptions options)
        : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Blog>().ToCollection("blogs");
        modelBuilder.Entity<Post>(p =>
        {
            p.ToCollection("posts");
            p.HasOne(x => x.blog).WithMany().HasForeignKey(x => x.blogId);
        });
    }
}
