db.amazon_ecommerce_voyage_latest_2048_binData.createSearchIndex(
  "scalar-quantized", // the binary quantized index is "binary-quantized"
  "vectorSearch",
  {
    "fields": [
      {
        "type": "vector",
        "path": "vector",
        "numDimensions": 2048,
        "similarity": "cosine",
        "quantization": "scalar" // "binary" for binary-quantized
      },
      { "type": "filter", "path": "lowCardinalityCategoryInt" },
      { "type": "filter", "path": "highCardinalityCategoryInt" },
      { "type": "filter", "path": "category" },
      { "type": "filter", "path": "price" }
    ]
  }
)
