import { MongoClient } from 'mongodb';

async function runConnectWithAuthSource() {
  const uriTestDb =
    'mongodb+srv://<db_username>:<db_password>@cluster0.mongodb.net/test?ssl=true&authSource=admin&w=majority';
  const client = await MongoClient.connect(uriTestDb);
  try {
    // perform actions on the client object
  } finally {
    await client.close();
  }
}
