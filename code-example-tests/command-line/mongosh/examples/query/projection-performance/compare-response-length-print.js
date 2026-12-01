// Test-only print helper. The harness wraps the last file of the chain in
// printjson(), which cannot wrap the const declarations in
// compare-response-length.js, so this expression-only file re-evaluates
// the example's comparison to emit its checkable value.
({ projectionSmaller: projectedLength < unprojectedLength })
