var client = new MongoClient("<connection string URI>");
var db = PlanetHierarchyDbContext.Create(client.GetDatabase("<database-name>"));
