db.runCommand({
   createIndexes: "theaters",
   indexes: [
      {
         key: { "location.geo": "2dsphere" },
         name: "geo_custom_granularity",
         coarsestIndexedLevel: 4,
         finestIndexedLevel: 20
      }
   ]
})
