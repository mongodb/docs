const { MongoClient } = require('mongodb');

let client;
async function getConnection() {
    if (!client) {
      
        client = new MongoClient(process.env.MONGODB_URI);
        client.on('connectionCreated', () => {
            console.log('New connection created successfully.');
        });

        // Connect to the database in the global scope
        await client.connect();
    }

    return client;
}
