import os

from langchain_mongodb.docstores import MongoDBDocStore

# Specify the namespace for your document store
connection_string = os.environ["MONGODB_URI"]
namespace = "<database-name>.<collection-name>"

# Initialize the MongoDBDocStore
docstore = MongoDBDocStore.from_connection_string(connection_string, namespace)
