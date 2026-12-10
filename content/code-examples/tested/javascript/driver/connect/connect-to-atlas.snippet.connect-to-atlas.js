import { MongoClient } from 'mongodb';

const uri =
  'mongodb+srv://<db_username>:<db_password>@<clusterName>.mongodb.net/?retryWrites=true&w=majority';
const client = new MongoClient(uri);

async function runConnectToAtlas() {
  try {
    await client.connect();
    const collection = client
      .db('<databaseName>')
      .collection('<collectionName>');
    // perform actions on the collection object
  } finally {
    await client.close();
  }
}
