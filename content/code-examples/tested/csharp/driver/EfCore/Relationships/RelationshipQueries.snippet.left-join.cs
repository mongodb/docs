var pairs = db.Posts
    .LeftJoin(
        db.Blogs,
        p => p.blogId,
        b => b._id,
        (p, b) => new { p.title, BlogName = b == null ? null : b.name })
    .OrderBy(x => x.title)
    .ToList();
