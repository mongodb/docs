const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");
const Expect = require("../../utils/comparison/Expect");
const { describeWithSampleData } = require("../../utils/sampleDataChecker");

jest.setTimeout(300000);

const dbName = "sample_mflix";
const collectionName = "movies";
const indexName = "default";
const indexTimeoutMs = 300000;

/**
 * Runs a mongosh script against the sample_mflix database and returns its
 * output. Index management goes through mongosh so the tests use the same
 * shell the examples do.
 */
function runMongosh(script) {
  const scriptPath = path.join(
    os.tmpdir(),
    `mongosh-quick-start-${process.pid}.js`
  );
  fs.writeFileSync(
    scriptPath,
    `db = db.getSiblingDB("${dbName}");\n${script}`
  );
  return execSync(
    `mongosh "${process.env.CONNECTION_STRING}" --quiet --file "${scriptPath}"`,
    { encoding: "utf8" }
  ).trim();
}

function listIndexes() {
  return JSON.parse(
    runMongosh(`print(JSON.stringify(db.${collectionName}.getSearchIndexes()))`)
  );
}

function defaultIndex() {
  return listIndexes().find((index) => index.name === indexName);
}

function isDynamicOnly(index) {
  const mappings = index?.latestDefinition?.mappings ?? {};
  return (
    mappings.dynamic === true && Object.keys(mappings.fields ?? {}).length === 0
  );
}

function createTutorialIndex() {
  runMongosh(
    `db.${collectionName}.createSearchIndex("${indexName}", { mappings: { dynamic: true } })`
  );
}

async function waitForQueryableIndex() {
  const deadline = Date.now() + indexTimeoutMs;
  while (Date.now() < deadline) {
    const index = defaultIndex();
    if (index?.queryable === true && index.status === "READY") return;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error(
    `Search index ${indexName} did not become queryable within ${indexTimeoutMs / 1000} seconds.`
  );
}

async function ensureIndex() {
  const indexes = listIndexes();
  const existing = indexes.find((index) => index.name === indexName);
  if (existing && !isDynamicOnly(existing)) {
    runMongosh(`db.${collectionName}.dropSearchIndex("${indexName}")`);
  }
  if (!existing || !isDynamicOnly(existing)) {
    createTutorialIndex();
  }
  await waitForQueryableIndex();
}

describeWithSampleData(
  "MongoDB Search Quick Start mongosh tests",
  () => {
    let searchAvailable = false;
    let preExistingIndex = false;
    let createdIndex = false;

    beforeAll(() => {
      try {
        const indexes = listIndexes();
        searchAvailable = true;
        const existing = indexes.find((index) => index.name === indexName);
        if (existing) {
          if (!isDynamicOnly(existing)) {
            console.warn(
              `Skipping MongoDB Search Quick Start tests: an index named ${indexName} ` +
                `already exists on ${dbName}.${collectionName} with a different definition.`
            );
            searchAvailable = false;
            return;
          }
          preExistingIndex = true;
        }
      } catch (error) {
        console.warn(
          "Skipping MongoDB Search Quick Start tests: the deployment must have " +
            `MongoDB Search installed. ${error.message}`
        );
        searchAvailable = false;
      }
    });

    afterAll(() => {
      if (createdIndex && !preExistingIndex) {
        try {
          runMongosh(`db.${collectionName}.dropSearchIndex("${indexName}")`);
        } catch (error) {
          // Ignore cleanup failures; the deployment may already be gone.
        }
      }
    });

    test("Should create an index named default", async () => {
      if (!searchAvailable) return;

      try {
        runMongosh(`db.${collectionName}.dropSearchIndex("${indexName}")`);
      } catch (error) {
        // The index may not exist yet.
      }

      const createIndexExample = "search/quick_start/create-index.js";
      const example = path.join(__dirname, "../../examples", createIndexExample);
      const source = fs
        .readFileSync(example, "utf8")
        .split("\n")
        .filter((line) => !/^\s*\/\/\s*:[a-z-]+:/.test(line))
        .join("\n")
        .trim();
      const script = path.join(os.tmpdir(), `quick-start-create-index.js`);
      fs.writeFileSync(script, `db = db.getSiblingDB("${dbName}");\n${source};`);
      execSync(
        `mongosh "${process.env.CONNECTION_STRING}" --quiet --file "${script}"`
      );

      createdIndex = true;
      await waitForQueryableIndex();
      expect(defaultIndex()).toBeDefined();
    });

    test("Should return three movies matching baseball in plot", async () => {
      if (!searchAvailable) return;
      await ensureIndex();

      await Expect.outputFromExampleFiles([
        "search/quick_start/basic-query.js",
      ])
        .withDbName(dbName)
        .shouldMatch("search/quick_start/basic-query-output.sh");
    });

    test("Should exclude comedy and romance genres", async () => {
      if (!searchAvailable) return;
      await ensureIndex();

      await Expect.outputFromExampleFiles([
        "search/quick_start/compound-query.js",
      ])
        .withDbName(dbName)
        .shouldMatch("search/quick_start/compound-query-output.sh");
    });

    test("Should return the three matches newest first", async () => {
      if (!searchAvailable) return;
      await ensureIndex();

      await Expect.outputFromExampleFiles([
        "search/quick_start/sort-query.js",
      ])
        .withDbName(dbName)
        .withOrderedSort()
        .shouldMatch("search/quick_start/sort-query-output.sh");
    });
  },
  "sample_mflix"
);
