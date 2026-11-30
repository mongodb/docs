You can use the ``autoEmbed`` type on all cluster tiers to index
text fields for automated embedding. When you index a field as
the ``autoEmbed`` type, |fts| uses the |voyage| embedding model
that you specify to generate vector embeddings for the text in
the source field.

You can use the :ref:`vectorSearch <fts-vectorSearch-ref>` operator
in your :pipeline:`$search` aggregation pipeline to query fields
indexed as the ``autoEmbed`` type. You can combine the query with a
lexical prefilter on other fields in the same index.