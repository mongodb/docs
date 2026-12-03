// :replace-start: {
//   "terms": {
//     "DotNetEnv.Env.GetString(\"CONNECTION_STRING\")": "\"<connection string URI>\"",
//     "\"test_relationship_queries\"": "\"<database-name>\""
//   }
// }
namespace Examples.EfCore.Relationships;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.EntityFrameworkCore.Extensions;

// :snippet-start: relationship-models
public class Blog
{
    public ObjectId _id { get; set; }
    public string name { get; set; } = null!;
}

public class Post
{
    public ObjectId _id { get; set; }
    public string title { get; set; } = null!;
    public ObjectId blogId { get; set; }
    public Blog blog { get; set; } = null!;
}
// :snippet-end:

// :snippet-start: relationship-context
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
// :snippet-end:

public class RelationshipQueries
{
    private readonly RelationshipDbContext _db;

    public RelationshipQueries(RelationshipDbContext db)
    {
        _db = db;
    }

    public static RelationshipDbContext CreateInstance()
    {
        // :snippet-start: relationship-instance
        var client = new MongoClient(DotNetEnv.Env.GetString("CONNECTION_STRING"));
        var db = RelationshipDbContext.Create(client.GetDatabase("test_relationship_queries"));
        // :snippet-end:
        return db;
    }

    public List<Post> IncludeRelated()
    {
        var db = _db;

        // :snippet-start: include-related
        var posts = db.Posts.Include(p => p.blog).ToList();
        // :snippet-end:
        return posts;
    }

    public List<string> LeftJoinBlogs()
    {
        var db = _db;

        // :snippet-start: left-join
        var pairs = db.Posts
            .LeftJoin(
                db.Blogs,
                p => p.blogId,
                b => b._id,
                (p, b) => new { p.title, BlogName = b == null ? null : b.name })
            .OrderBy(x => x.title)
            .ToList();
        // :snippet-end:
        return pairs.Select(p => $"{p.title}: {p.BlogName ?? "none"}").ToList();
    }

    public string SeparateQueries()
    {
        var db = _db;

        // :snippet-start: separate-queries
        var post = db.Posts.FirstOrDefault(p => p.title == "Post 1");
        var blog = post == null
            ? null
            : db.Blogs.FirstOrDefault(b => b._id == post.blogId);
        // :snippet-end:
        return post == null ? "Post 1 not found" : $"{post.title}: {blog?.name}";
    }
}
// :replace-end:
