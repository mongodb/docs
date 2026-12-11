//	:replace-start: {
//	  "terms": {
//	    "_uri": "\"mongodb+srv://<db_username>:<db_password>@<clusterName>.mongodb.net/?retryWrites=true&w=majority\"",
//	    "\"connect_example_db\"": "\"<databaseName>\""
//	  }
//	}

using DotNetEnv;
using MongoDB.Bson;
using MongoDB.Driver;

namespace Examples.Connect;

public class ConnectToAtlas
{
    private readonly string _uri = Env.GetString("CONNECTION_STRING",
        "Env variable not found. Verify you have a .env file with a valid connection string.");

    public BsonDocument RunApp()
    {
        // :snippet-start: connect-to-atlas
        var client = new MongoClient(_uri);
        var database = client.GetDatabase("connect_example_db");
        // :snippet-end:

        // Ping the deployment so the test can confirm the client connected.
        var result = database.RunCommand<BsonDocument>(new BsonDocument("ping", 1));
        client.Dispose();
        return result;
    }
}
// :replace-end:
