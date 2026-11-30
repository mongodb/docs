.. list-table::
   :header-rows: 1
   :widths: 20 10 20 50

   * - Field
     - Type
     - Necessity
     - Description

   * - ``exact``
     - Boolean
     - Optional
     - Flag that specifies whether to run |enn| or |ann| search. Value
       can be one of the following:

       - ``false`` - to run |ann| search
       - ``true`` - to run |enn| search

       If omitted, defaults to ``false``.

       .. include:: /includes/query/operators-collectors/vector-search/facts/avs-requirements-cluster-version-ann-enn.rst

   * - ``filter``
     - Object
     - Optional
     - |fts| :ref:`operator <operators-ref>` to use to pre-filter
       documents based on metadata or specific search criteria.

       To learn more, see :ref:`fts-vectorSearch-pre-filter`.

   * - ``limit``
     - Int
     - Required
     - Number (of type ``int`` only) of documents to return in the
       results. This value can't exceed the value of ``numCandidates`` if
       you specify ``numCandidates``.

       On sharded clusters, you must use :pipeline:`$limit` after the
       :pipeline:`$search` stage to limit the number of documents in the
       results.

   * - ``numCandidates``
     - Int
     - Optional
     - Number of nearest neighbors to use during the search. Value must
       be less than or equal to (``<=``) ``10000``. You can't specify a
       number less than the number of documents to return (``limit``).

       On |service| clusters, if you omit this field for an |ann|
       search, |fts| computes a value based on the ``limit`` value and
       the configured quantization.

       If you specify ``numCandidates``, experiment with the value
       until you achieve the recall and performance you want. To learn
       more, see :ref:`avs-improve-results`.

   * - ``path``
     - String
     - Required
     - Indexed :ref:`vector <bson-data-types-vector>` type field to
       search.

   * - ``queryVector``
     - Array of Integers or Floats
     - Required
     - Array of numbers of ``float32``, |bson|
       :ref:`BinData <server-binData-method>` vectors with subtype
       ``float32``, or |bson| :ref:`BinData <server-binData-method>`
       vectors with subtype ``int1`` or ``int8`` type that represent the
       query vector.

       You can use ``queryVector`` only to query :ref:`vector
       <bson-data-types-vector>` type fields. To query
       :ref:`autoEmbed <bson-data-types-autoembed>` type fields,
       use ``query``.

       To learn more about generating |bson| ``binData``
       vectors with subtype ``float32``, ``int8``, or ``int1``,
       see :ref:`avs-bindata-vector-subtype`.

       The array size must match the number of vector dimensions
       (``numDimensions``) specified in the :ref:`index definition
       <bson-data-types-vector>` for the field.

       You must embed your query with the same model that you used to
       embed the data.

       You can query your embeddings with full-fidelity vectors if
       the vector subtype is the same. This behavior is only possible with
       ``binData`` vectors with subtype ``float32``. If you use any other
       subtype (``int8`` or ``int1``), |fts| doesn't return any results or errors.

   * - ``score``
     - Object
     - Optional
     - Score assigned to matching search term results. Use one of
       the following options to modify the score:

       - ``boost``: multiply the result score by the given number.
       - ``constant``: replace the result score with the given number.
       - ``function``: replace the result score using the given
         expression.

       For information on using ``score`` in your query, see
       :ref:`scoring-ref`.