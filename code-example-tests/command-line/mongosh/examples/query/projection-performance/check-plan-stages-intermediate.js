// :snippet-start: check-plan-stages-intermediate
JSON.stringify(es.executionStages).match(/COLLSCAN|IXSCAN|FETCH/g)
// :snippet-end:
