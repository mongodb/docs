//	:replace-start: {
//	  "terms": {
//	    "process.env.CONNECTION_STRING": "\"mongodb+srv://<db_username>:<db_password>@<clusterName>.mongodb.net/?retryWrites=true&w=majority\"",
//	    "export async function": "async function",
//	    "'connect_example_db'": "\"<databaseName>\"",
//	    "'connect_example_collection'": "\"<collectionName>\""
//	  }
//	}
// :snippet-start: connect-to-atlas
import { MongoClient } from 'mongodb';

const uri = process.env.CONNECTION_STRING;
const client = new MongoClient(uri);

export async function runConnectToAtlas() {
  try {
    await client.connect();
    const collection = client
      .db('connect_example_db')
      .collection('connect_example_collection');
    // perform actions on the collection object
    const result = await client.db('admin').command({ ping: 1 }); // :remove:
    return result; // :remove:
  } finally {
    await client.close();
  }
}
// :snippet-end:
// :replace-end:
