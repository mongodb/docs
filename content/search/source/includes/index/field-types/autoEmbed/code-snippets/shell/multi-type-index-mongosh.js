use sample_mflix;
db.movies.createSearchIndex(
  "default",
  {
    "mappings": {
      "dynamic": false,
      "fields": {
        "genres": {
          "type": "token"
        },
        "plot": [
          {
            "type": "string"
          },
          {
            "type": "autoEmbed",
            "model": "voyage-4",
            "modality": "text"
          }
        ]
      }
    }
  }
)
