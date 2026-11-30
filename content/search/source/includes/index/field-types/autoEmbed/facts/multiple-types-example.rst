You can index a source field as the ``autoEmbed`` type and as a
different type in the same index definition. To do so, specify an
array of type definitions for the field. This lets you run a
semantic search and pre-filter the results on the same field.

The following index definition indexes the ``plot`` field as both
the ``string`` type and the ``autoEmbed`` type. It also indexes the
``genres`` field as the ``token`` type so that you can pre-filter the
results by genre:
