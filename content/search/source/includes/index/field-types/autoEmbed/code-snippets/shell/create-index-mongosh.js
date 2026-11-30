db.<collection>.createSearchIndex(
  "default",
  {
    "mappings": {
      "dynamic": false,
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
  }
)
