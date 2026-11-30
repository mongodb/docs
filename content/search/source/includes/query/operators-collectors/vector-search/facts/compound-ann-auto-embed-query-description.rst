The following query uses the ``vectorSearch`` operator in the
:pipeline:`$search` stage to pre-filter the movie documents and then
perform an |ann| search for movies. Specifically, the query:

- Uses the :ref:`compound-ref` to pre-filter the documents to:

  - Include movies that have ``Drama`` in the ``genres`` field
  - Exclude movies that have ``Comedy`` in the ``genres`` field

- Searches the ``plot`` field, which is indexed as the ``autoEmbed``
  type, for the string *crime, friendship, and redemption*.
- Considers up to ``100`` nearest neighbors.
- Limits the output to ``10`` documents only.
