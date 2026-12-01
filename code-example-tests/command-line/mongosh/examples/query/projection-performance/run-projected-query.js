// :snippet-start: run-projected-query
db.listingsAndReviews.find(
   { bedrooms: { $gt: 1 } },
   { name: 1, bedrooms: 1 }
).limit(100)
.toArray()
// :snippet-end:
