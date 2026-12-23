db.all_dims_amazon_dataset.createSearchIndex(
  "all_dims_scalar", // the binary quantized index is "all_dims_binary"
  "vectorSearch",
  {
    "fields": [
      {
        "type": "vector",
        "path": "embedding", // 2048-dimension voyage-3.5 embedding
        "numDimensions": 2048,
        "similarity": "cosine",
        "quantization": "scalar" // "binary" for all_dims_binary
      },
      {
        "type": "vector",
        "path": "1024_embedding", // first 1024 dimensions, renormalized
        "numDimensions": 1024,
        "similarity": "cosine",
        "quantization": "scalar"
      },
      {
        "type": "vector",
        "path": "512_embedding",
        "numDimensions": 512,
        "similarity": "cosine",
        "quantization": "scalar"
      },
      {
        "type": "vector",
        "path": "256_embedding",
        "numDimensions": 256,
        "similarity": "cosine",
        "quantization": "scalar"
      }
    ]
  }
)
