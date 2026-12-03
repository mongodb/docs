var post = db.Posts.FirstOrDefault(p => p.title == "Post 1");
var blog = post == null
    ? null
    : db.Blogs.FirstOrDefault(b => b._id == post.blogId);
