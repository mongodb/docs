// :snippet-start: basic-query
db.movies.aggregate([
  {
    $search:
    {
      "text": {
        "query": "baseball",
        "path": "plot"
      }
    }
  },
  {
    $limit: 3
  },
  {
    $project: {
      "_id": 0,
      "title": 1,
      "plot": 1
    }
  }
])
// :snippet-end:
