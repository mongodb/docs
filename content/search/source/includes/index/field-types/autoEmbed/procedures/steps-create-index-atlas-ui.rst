Choose the :guilabel:`JSON Editor` configuration method in the
{+atlas-ui+} and then select the database and collection.

.. include:: /includes/index/shared/facts/fts-jsonib-index-definition.rst

.. literalinclude:: /includes/index/field-types/autoEmbed/code-snippets/json/search-index-ui.json
   :language: json
   :linenos:
   :copyable: true

In the preceding index definition, replace ``<field-name>`` with the
name of the field for which you want to automatically generate
embeddings. For each option that lists values separated by pipes
(``|``), choose one value and delete the others. For ``maxEdges`` and
``numEdgeCandidates``, specify a value in the range shown.
``numDimensions``, ``maxEdges``, and ``numEdgeCandidates`` must be
integers. To learn more about each option and its supported values, see
:ref:`fts-autoembed-field-type-properties`.
