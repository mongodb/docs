// :snippet-start: explain-counters-after
es = db.listingsAndReviews.find(
   { bedrooms: { $gt: 1 } },
   { name: 1, bedrooms: 1, _id: 0 }
).explain("executionStats").executionStats;
console.log(`Examined ${es.totalKeysExamined} keys, ${es.totalDocsExamined} documents\nKeys Used: ${es.totalKeysExamined > 0}\nCovered: ${es.totalDocsExamined === 0}`)
// :snippet-end:
