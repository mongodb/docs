// Test-only helper. The full unprojected documents contain free-text fields
// that the comparison engine cannot parse, so this file summarizes the
// unprojected query result instead of returning the documents themselves.
({
  returnedCount: db.listingsAndReviews
    .find({ bedrooms: { $gt: 1 } })
    .limit(100)
    .toArray().length,
  allHaveListingUrl: db.listingsAndReviews
    .find({ bedrooms: { $gt: 1 } })
    .limit(100)
    .toArray()
    .every((doc) => "listing_url" in doc),
})
