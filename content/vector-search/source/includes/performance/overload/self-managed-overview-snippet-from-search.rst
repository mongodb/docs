.. This file is snippet output generated from content/search/source/includes/performance/overload/self-managed-overview.rst.
   Do not modify this file. Edit the source file instead.

Load shedding protects the search process from memory exhaustion
and from the latency collapse that occurs when a process accepts
more concurrent work than it can complete.

``mongot`` runs queries in a fixed execution pool. Under heavy
query load, ``mongot`` limits the number of queries that run
concurrently and the number that wait in the query queue. When
the queue is full and
``advancedConfigs.searchQueryAdmissionControl.virtualQueueCapacity``
is ``false``, ``mongot`` rejects excess queries with a capacity
error but continues to process operational commands.

