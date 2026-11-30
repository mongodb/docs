from pymongo import MongoClient

# connect to your Atlas deployment
uri = "<connection-string>"
client = MongoClient(uri)

# set namespace
database = client["sample_mflix"]
collection = database["movies"]

# define query
query = [
  {
    "$search": {
      "index": "<index-name>",
      "vectorSearch": {
        "path": "plot",
        "query": {
          "text": "crime, friendship, and redemption"
        },
        "filter": {
          "text": {
            "path": "plot",
            "query": "reluctant hero"
          }
        },
        "numCandidates": 100,
        "limit": 10
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "title": 1,
      "genres": 1,
      "plot": 1
    }
  }
]

# run query and print results
results = collection.aggregate(query)
for document in results:
    print(document)
