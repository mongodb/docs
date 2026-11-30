from pymongo import MongoClient
from pymongo.operations import SearchIndexModel

# connect to your Atlas deployment
uri = "<connection-string>"
client = MongoClient(uri)

# set namespace
database = client["<database>"]
collection = database["<collection>"]

# define your MongoDB Search index
search_index_model = SearchIndexModel(
    definition={
        "mappings": {
            "dynamic": False,
            "fields": {
                "<field-name>": {
                    "type": "autoEmbed",
                    "modality": "text",
                    "model": "voyage-4-lite | voyage-4 | voyage-4-large | voyage-code-4 | voyage-code-3",
                    "numDimensions": 256 | 512 | 1024 | 2048,
                    "similarity": "euclidean | cosine | dotProduct",
                    "quantization": "float | scalar | binary | binaryNoRescore",
                    "indexingMethod": "hnsw | flat",
                    "hnswOptions": {
                        "maxEdges": 16-64,
                        "numEdgeCandidates": 100-3200
                    }
                }
            }
        }
    },
    name="default",
)

# create the index
result = collection.create_search_index(model=search_index_model)
print(f"New index name: {result}")
