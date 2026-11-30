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
       results. This value can't exceed the value of
       ``numCandidates``.

   * - ``numCandidates``
     - Int
     - Required
     - Number of nearest neighbors to use during the search. You
       can't specify a number less than the number of documents to
       return (``limit``).

   * - ``path``
     - String
     - Required
     - Indexed :ref:`autoEmbed <bson-data-types-autoembed>` type
       field to search.

   * - ``query``
     - Object
     - Required
     - Object that specifies the query context. |fts| supports the
       ``text`` query.

   * - | ``query.``
       | ``text``
     - String
     - Required
     - Text to search for. |fts| generates the embedding from the
       query text using the model specified in the index
       definition.

       You can't use ``queryVector`` to query an ``autoEmbed``
       type field. If you specify ``queryVector``, |fts| returns
       the following error, where ``<field>`` is the ``path``
       in your query:

       .. code-block:: none
          :copyable: false

          <field> must be indexed as "vector".

       Support for ``queryVector`` on ``autoEmbed`` type fields
       is coming soon.