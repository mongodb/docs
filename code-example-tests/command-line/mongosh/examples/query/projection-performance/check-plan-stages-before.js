// :snippet-start: check-plan-stages-before
JSON.stringify(es.executionStages).match(/COLLSCAN|IXSCAN|FETCH/g)
// :snippet-end:
