db.listingsAndReviews.find(
   { bedrooms: { $gt: 1 } }
).limit(100)
.toArray()
