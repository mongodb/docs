var posts = db.Posts.Include(p => p.blog).ToList();
