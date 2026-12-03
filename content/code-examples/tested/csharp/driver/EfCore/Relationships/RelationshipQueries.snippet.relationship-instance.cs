var client = new MongoClient("<connection string URI>");
var db = RelationshipDbContext.Create(client.GetDatabase("<database-name>"));
