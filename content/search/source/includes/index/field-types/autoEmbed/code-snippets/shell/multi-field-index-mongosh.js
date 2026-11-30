use sample_mflix;
db.movies.createSearchIndex(
  "default",
  {
    "mappings": {
      "dynamic": false,
      "fields": {
        "_id": { "type": "objectId" },
        "genres": { "type": "token" },
        "title": {
            "type": "autoEmbed",
            "model": "voyage-4-large",
            "modality": "text",
            "quantization": "scalar"
        },
        "plot": {
            "type": "autoEmbed",
            "model": "voyage-4",
            "modality": "text",
            "quantization": "scalar"
        }
      }
    }
  }
)