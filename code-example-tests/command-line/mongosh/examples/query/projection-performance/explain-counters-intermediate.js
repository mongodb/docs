// :snippet-start: explain-counters-intermediate
es = db.listingsAndReviews.find(
   { bedrooms: { $gt: 1 } },
   { name: 1, bedrooms: 1 }
).explain("executionStats").executionStats;
console.log(`Examined ${es.totalKeysExamined} keys, ${es.totalDocsExamined} documents\nKeys Used: ${es.totalKeysExamined > 0}\nCovered: ${es.totalDocsExamined === 0}`)
// :snippet-end:
