// :snippet-start: check-plan-stages-after
JSON.stringify(es.executionStages).match(/COLLSCAN|IXSCAN|FETCH/g)
// :snippet-end:
