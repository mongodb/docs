db.movies.aggregate([
  {
    "$search": {
      "index": "default",
      "vectorSearch": {
        "path": "plot",
        "query": {
          "text": "crime, friendship, and redemption"
        },
        "filter": {
          "equals": {
            "path": "genres",
            "value": "Drama"
          }
        },
        "numCandidates": 20,
        "limit": 4
      }
    }
  },
  { "$project": { "_id": 1, "title": 1 } }
])
