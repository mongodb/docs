#!/bin/bash

TOC_DIR="../../content/table-of-contents";
OUTPUT_PATH_RELATIVE_TO_TOC_DIR="../../platform/docs-site/src/context/toc-data/data.copied.ts";

# On a locale build, onPreBuild already wrote this locale's TOC; keep it
# rather than overwrite it with English.
LOCALE_TOC_HEADER="// Auto-generated from toc.json (locale build: $DOCS_LOCALE)";
TOC_DATA_FILE="src/context/toc-data/data.copied.ts";
if [ -n "${DOCS_LOCALE:-}" ] && [ "$DOCS_LOCALE" != "en-us" ] \
  && [ "$(head -n 1 "$TOC_DATA_FILE" 2>/dev/null)" = "$LOCALE_TOC_HEADER" ]; then
  echo "DOCS_LOCALE is \"$DOCS_LOCALE\"; keeping the TOC the SSG extension wrote for this locale build.";
  exit 0;
fi

echo "Building table of contents...";

echo "Navigating to: $TOC_DIR";
cd $TOC_DIR;

echo "Installing dependencies...";
pnpm i;

echo "Running toc:build...";
pnpm build;

echo -e "\nCopying content/table-of-contents/output/toc.json to platform/docs-site/src/context/toc-data/data.copied.ts\n";
# Create data.copied.ts with proper TypeScript format
echo "// Auto-generated from toc.json" > $OUTPUT_PATH_RELATIVE_TO_TOC_DIR
echo -n "export const tocData = " >> $OUTPUT_PATH_RELATIVE_TO_TOC_DIR
cat ./output/toc.json >> $OUTPUT_PATH_RELATIVE_TO_TOC_DIR
echo " as const;" >> $OUTPUT_PATH_RELATIVE_TO_TOC_DIR

echo "Table of contents build completed successfully!";
