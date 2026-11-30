The following query uses the ``filter`` option of the
``vectorSearch`` operator to pre-filter the semantic search results.
You don't need a :pipeline:`$match` stage. The query searches the
``plot`` field for the string *crime, friendship, and redemption*,
considers up to ``100`` nearest neighbors, and returns ``10``
documents.

The query uses the :ref:`text-ref` to filter only movies that have
the terms ``reluctant`` or ``hero`` in the ``plot`` field. The
``text`` operator matches documents that contain any of the terms.
To match the exact phrase instead, use the :ref:`phrase-ref`.
