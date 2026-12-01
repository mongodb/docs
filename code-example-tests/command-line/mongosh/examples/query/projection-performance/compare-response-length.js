// :snippet-start: compare-response-length
const unprojectedLength = db.system.profile.find(
   { "command.find": "listingsAndReviews", "command.projection": { $exists: false } }
).sort({ ts: -1 }).limit(1).next().responseLength;

const projectedLength = db.system.profile.find(
   { "command.find": "listingsAndReviews", "command.projection": { $exists: true } }
).sort({ ts: -1 }).limit(1).next().responseLength;

console.log(`Response is ${projectedLength} bytes projected, ${unprojectedLength} bytes unprojected\nProjection smaller: ${projectedLength < unprojectedLength}`)
// :snippet-end:
