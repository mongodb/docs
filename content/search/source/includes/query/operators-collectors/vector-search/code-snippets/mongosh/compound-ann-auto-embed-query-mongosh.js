db.movies.aggregate([
  {
    "$search": {
      "index": "<index-name>",
      "vectorSearch": {
        "path": "plot",
        "query": {
          "text": "crime, friendship, and redemption"
        },
        "filter": {
          "compound": {
            "must": [{
              "equals": {
                "path": "genres",
                "value": "Drama"
              }
            }],
            "mustNot": [{
              "equals": {
                "path": "genres",
                "value": "Comedy"
              }
            }]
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
])