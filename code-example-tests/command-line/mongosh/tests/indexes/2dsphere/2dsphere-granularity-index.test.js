const { execSync } = require("child_process");
const Expect = require("../../../utils/comparison/Expect");
const { describeWithSampleData } = require("../../../utils/sampleDataChecker");

jest.setTimeout(10000);

const dbName = "sample_mflix";

describeWithSampleData("mongosh 2dsphere index granularity tests", () => {

  // Drop only the index the example creates. Do not drop the database or
  // all indexes, because sample_mflix.theaters ships with its own
  // geospatial index that other tests rely on.
  afterEach(() => {
    const mongoUri = process.env.CONNECTION_STRING;
    const command = `mongosh "${mongoUri}" --quiet --eval "db = db.getSiblingDB('${dbName}'); db.theaters.dropIndex('geo_custom_granularity');"`;

    try {
      execSync(command, { encoding: "utf8" });
    } catch (error) {
      // The index may not exist if the test failed before creating it.
      console.error(
        `Failed to drop index 'geo_custom_granularity' on '${dbName}.theaters':`,
        error.message
      );
    }
  });

  test("Should create a 2dsphere index with custom granularity levels", async () => {
    await Expect
      .outputFromExampleFiles([
        "indexes/2dsphere/create-granularity-index/create-index.js",
        "indexes/2dsphere/create-granularity-index/get-indexes.js"
      ])
      .withDbName(dbName)
      // 2dsphereIndexVersion defaults to 3 before MongoDB 8.3 and 4 from 8.3
      // on. output-v3.sh matches this suite's CI server; output-v4.sh is the
      // hand-maintained 8.3+ presentation variant for docs and isn't
      // asserted here, so still ignore the field as a guard either way.
      .withIgnoredFields("2dsphereIndexVersion")
      .shouldMatch("indexes/2dsphere/create-granularity-index/output-v3.sh");
  });

}, dbName);
