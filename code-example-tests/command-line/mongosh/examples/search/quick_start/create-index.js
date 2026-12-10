// :snippet-start: create-index
db.movies.createSearchIndex(
   "default",
   { mappings: { dynamic: true } }
)
// :snippet-end:
