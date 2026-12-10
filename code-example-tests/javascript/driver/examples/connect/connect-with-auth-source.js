//	:replace-start: {
//	  "terms": {
//	    "process.env.CONNECTION_STRING": "\"mongodb+srv://<db_username>:<db_password>@cluster0.mongodb.net/test?ssl=true&authSource=admin&w=majority\"",
//	    "export async function": "async function"
//	  }
//	}
// :snippet-start: connect-with-auth-source
import { MongoClient } from 'mongodb';

export async function runConnectWithAuthSource() {
  let result; // :remove:
  const uriTestDb = process.env.CONNECTION_STRING;
  const client = await MongoClient.connect(uriTestDb);
  try {
    // perform actions on the client object
    result = await client.db('admin').command({ ping: 1 }); // :remove:
  } finally {
    await client.close();
  }
  return result; // :remove:
}
// :snippet-end:
// :replace-end:
