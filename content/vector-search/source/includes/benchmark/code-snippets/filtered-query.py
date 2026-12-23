# filtered query: excludes 99% of the corpus (highCardinalityCategoryInt has
# 10,000 approximately uniform values). The benchmark used <= 5000, 2000, 1000,
# 100, and 10 to exclude 50%, 80%, 90%, 99%, and 99.9% of the corpus, plus an
# unfiltered baseline, at limit 100 with the system-computed numCandidates
# (800 for scalar quantization, 1600 for binary).
query = [
  {
    "$vectorSearch": {
      "index": "scalar-quantized",  # or "binary-quantized"
      "path": "vector",
      "queryVector": embedding.tolist(),
      "numCandidates": candidates,
      "limit": k,
      "concurrent": True,
      "filter": {"highCardinalityCategoryInt": {"$lte": 100}}
    }
  },
  {
    "$project": {"vector": 0}
  }
]
