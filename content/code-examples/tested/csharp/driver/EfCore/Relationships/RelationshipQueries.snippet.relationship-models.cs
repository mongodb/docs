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
