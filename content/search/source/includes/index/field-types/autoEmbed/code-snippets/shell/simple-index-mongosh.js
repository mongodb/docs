use sample_mflix;
db.movies.createSearchIndex(
  "default",
  {
    "mappings": {
        "dynamic": false,
        "fields": {
        "_id": { "type": "objectId" },
        "title": { "type": "string" },
        "genres": { "type": "token" },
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