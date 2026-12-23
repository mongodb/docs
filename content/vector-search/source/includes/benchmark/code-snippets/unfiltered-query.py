# unfiltered query
query = [
  {
    "$vectorSearch": {
      "index": "scalar-quantized",  # or "binary-quantized"
      "path": "vector",
      "queryVector": embedding.tolist(),
      "numCandidates": candidates,
      "limit": k,
      "concurrent": True
    }
  },
  {
    "$project": {"vector": 0}
  }
]
