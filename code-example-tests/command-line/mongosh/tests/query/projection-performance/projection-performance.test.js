const Expect = require("../../../utils/comparison/Expect");
const { execSync } = require("child_process");
const { describeWithSampleData } = require("../../../utils/sampleDataChecker");

const dbName = "sample_airbnb";

describeWithSampleData("Projection performance examples", () => {

  afterEach(() => {
    execSync(
      `mongosh "${process.env.CONNECTION_STRING}" --quiet --eval "db = db.getSiblingDB('${dbName}'); db.setProfilingLevel(0);"`,
      { encoding: "utf8" }
    );
  });

  test("Should enable the database profiler at level 2", async () => {
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/enable-profiler.js"
      ])
      .withDbName(dbName)
      .shouldResemble("query/projection-performance/enable-profiler-output.sh")
      .withSchema({
        count: 1,
        requiredFields: ["was", "ok"],
        fieldValues: { was: 0, ok: 1 }
      });
  });

  test("Should return at least one document with and without a projection", async () => {
    // Without a projection, fields outside the projected set are returned.
    // The full documents contain free-text fields the comparison engine
    // cannot parse, so a test-only verify file summarizes the result.
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/run-unprojected-query.js",
        "query/projection-performance/run-unprojected-query-verify.js"
      ])
      .withDbName(dbName)
      .shouldMatch("query/projection-performance/run-unprojected-query-verify-output.sh");

    // With a projection, only the requested fields are returned. The
    // projection output is deterministic, so match the recorded documents
    // exactly, which also confirms "listing_url" is absent.
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/run-projected-query.js"
      ])
      .withDbName(dbName)
      .shouldMatch("query/projection-performance/run-projected-query-output.sh");
  });

  test("Should record a smaller responseLength for the projected query", async () => {
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/enable-profiler.js",
        "query/projection-performance/run-unprojected-query.js",
        "query/projection-performance/run-projected-query.js",
        "query/projection-performance/compare-response-length.js",
        "query/projection-performance/compare-response-length-verify.js"
      ])
      .withDbName(dbName)
      .shouldMatch("query/projection-performance/compare-response-length-verify-output.sh");
  });

  test("Should format the response length comparison as displayed in the docs", async () => {
    // Byte counts vary by deployment, so the recorded numbers in the docs
    // are informational only. The schema checks that the profiler-derived
    // message renders and that the projection produced the smaller response.
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/enable-profiler.js",
        "query/projection-performance/run-unprojected-query.js",
        "query/projection-performance/run-projected-query.js",
        "query/projection-performance/compare-response-length.js",
        "query/projection-performance/compare-response-length-print.js"
      ])
      .withDbName(dbName)
      .shouldResemble("query/projection-performance/compare-response-length-print-output.sh")
      .withSchema({
        count: 1,
        requiredFields: ["projectionSmaller"],
        fieldValues: { projectionSmaller: true }
      });
  });

  test("Should examine every document before creating an index", async () => {
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/explain-counters-before.js",
        "query/projection-performance/save-execution-time-unindexed.js",
        "query/projection-performance/check-plan-stages-before.js"
      ])
      .withDbName(dbName)
      .shouldMatch("query/projection-performance/check-plan-stages-before-output.sh");
  });

  // Only these tests create the bedrooms_1 index, so only they
  // pay the cost of dropping it.
  describe("Non-covering index examples", () => {
    afterEach(() => {
      execSync(
        `mongosh "${process.env.CONNECTION_STRING}" --quiet --eval "db = db.getSiblingDB('${dbName}'); db.listingsAndReviews.dropIndex('bedrooms_1');"`,
        { encoding: "utf8" }
      );
    });

    test("Should create the non-covering index", async () => {
      await Expect
        .outputFromExampleFiles([
          "query/projection-performance/create-noncovering-index.js"
        ])
        .withDbName(dbName)
        .shouldMatch("bedrooms_1");
    });

    test("Should fetch documents while the index does not cover the projection", async () => {
      await Expect
        .outputFromExampleFiles([
          "query/projection-performance/create-noncovering-index.js",
          "query/projection-performance/explain-counters-intermediate.js",
          "query/projection-performance/check-plan-stages-intermediate.js"
        ])
        .withDbName(dbName)
        .shouldMatch("query/projection-performance/check-plan-stages-intermediate-output.sh");
    });
  });

  // Only these tests create the bedrooms_1_name_1 index, so only they
  // pay the cost of dropping it.
  describe("Covering index examples", () => {
    afterEach(() => {
      execSync(
        `mongosh "${process.env.CONNECTION_STRING}" --quiet --eval "db = db.getSiblingDB('${dbName}'); db.listingsAndReviews.dropIndex('bedrooms_1_name_1');"`,
        { encoding: "utf8" }
      );
    });

    test("Should create the covering index", async () => {
      await Expect
        .outputFromExampleFiles([
          "query/projection-performance/create-covering-index.js"
        ])
        .withDbName(dbName)
        .shouldMatch("bedrooms_1_name_1");
    });

    test("Should examine zero documents once the covering index exists", async () => {
      await Expect
        .outputFromExampleFiles([
          "query/projection-performance/create-covering-index.js",
          "query/projection-performance/explain-counters-before.js",
          "query/projection-performance/save-execution-time-unindexed.js",
          "query/projection-performance/explain-counters-after.js",
          "query/projection-performance/save-execution-time-covered.js",
          "query/projection-performance/check-plan-stages-after.js"
        ])
        .withDbName(dbName)
        .shouldMatch("query/projection-performance/check-plan-stages-after-output.sh");
    });
  });

  test("Should turn off the database profiler", async () => {
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/enable-profiler.js",
        "query/projection-performance/disable-profiler.js"
      ])
      .withDbName(dbName)
      .shouldResemble("query/projection-performance/disable-profiler-output.sh")
      .withSchema({
        count: 1,
        requiredFields: ["was", "ok"],
        fieldValues: { was: 2, ok: 1 }
      });
  });

  test("Should report profiling as disabled after turning off the profiler", async () => {
    await Expect
      .outputFromExampleFiles([
        "query/projection-performance/enable-profiler.js",
        "query/projection-performance/disable-profiler.js",
        "query/projection-performance/disable-profiler-status.js"
      ])
      .withDbName(dbName)
      .shouldResemble("query/projection-performance/disable-profiler-status-output.sh")
      .withSchema({
        count: 1,
        requiredFields: ["was", "ok"],
        fieldValues: { was: 0, ok: 1 }
      });
  });

}, dbName);
