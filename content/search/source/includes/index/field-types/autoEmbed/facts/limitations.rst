The following limitations apply:

- You can't use a field name that begins with ``_autoEmbed`` at the
  top level of the index mappings. This namespace is reserved for
  internal use.
- You can't enable :ref:`dynamic mappings <fts-dynamic-mappings>` at
  any level in index definitions that contain the ``autoEmbed``
  type. This applies when you create or update the index. Use
  :ref:`static mappings <fts-static-mappings>` instead.
- You can't use the ``autoEmbed`` type in a ``typeSet`` definition.
  To learn which types a type set accepts, see
  :ref:`fts-configure-dynamic-mappings`.
- You can't use :ref:`storedSource <fts-stored-source-definition>` in
  index definitions that contain the ``autoEmbed`` type.
- You can't index fields inside an :ref:`embeddedDocuments
  <bson-data-types-embedded-documents>` type field as the
  ``autoEmbed`` type. You can index fields inside a :ref:`document
  <bson-data-types-document>` type field as the ``autoEmbed`` type.
- You can't specify a ``path`` option in an ``autoEmbed`` type field
  definition. The field name in the index mappings identifies the
  source field. For example, |fts| rejects the following ``fields``
  mapping:

  .. code-block:: json
     :copyable: false

     {
       "title": {
         "type": "autoEmbed",
         "path": "title",
         "model": "voyage-4",
         "modality": "text"
       }
     }

- You can't declare the same source path for more than one
  ``autoEmbed`` type field. This includes a literal dotted field
  name, such as ``parent.child``, and the same path nested inside a
  ``document`` type field. For example, |fts| rejects the following
  ``fields`` mapping:

  .. code-block:: json
     :copyable: false

     {
       "parent.child": {
         "type": "autoEmbed",
         "model": "voyage-4-lite",
         "modality": "text"
       },
       "parent": {
         "type": "document",
         "dynamic": false,
         "fields": {
           "child": {
             "type": "autoEmbed",
             "model": "voyage-4",
             "modality": "text"
           }
         }
       }
     }

  To index the nested field, remove the ``parent.child`` field and
  keep only the nested ``document`` type definition:

  .. code-block:: json
     :copyable: true

     {
       "parent": {
         "type": "document",
         "dynamic": false,
         "fields": {
           "child": {
             "type": "autoEmbed",
             "model": "voyage-4",
             "modality": "text"
           }
         }
       }
     }

- You can't remove all ``autoEmbed`` type fields from an index.
- You can't index a source field as the ``autoEmbed`` type and as the
  :ref:`document <bson-data-types-document>`, :ref:`embeddedDocuments
  <bson-data-types-embedded-documents>`, or :ref:`geo
  <bson-data-types-geo>` type at the same path. You can index a
  source field as the ``autoEmbed`` type and as a scalar type, such
  as ``string`` or ``token``, at the same path. For example, the
  following ``fields`` mapping indexes the ``plot`` field as both the
  ``token`` type and the ``autoEmbed`` type:

  .. code-block:: json

     {
       "plot": [
         {
           "type": "token"
         },
         {
           "type": "autoEmbed",
           "model": "voyage-4",
           "modality": "text"
         }
       ]
     }

  For a complete example, see
  :ref:`fts-autoembed-field-type-multiple-types`.
- You can't :ref:`sort <sort-ref>` on a field that you index as the
  ``autoEmbed`` type.
- You can't create an index for the ``autoEmbed`` type from the
  {+atlas-ui+} :guilabel:`Visual Editor`. Instead, use the
  :guilabel:`JSON Editor`.
- If your index definition contains an ``autoEmbed`` type field, the
  :ref:`exists <exists-ref>` operator might not match documents on a
  field that you declare without a type, such as ``"b": []``. |fts|
  doesn't carry declarations that add no type into the index that it
  builds for automated embedding. For example, the following
  ``fields`` mapping declares the ``b`` field without a type:

  .. code-block:: json

     {
       "a": {
         "type": "document",
         "dynamic": false,
         "fields": {
           "b": [],
           "c": {
             "type": "autoEmbed",
             "model": "voyage-4",
             "modality": "text"
           }
         }
       }
     }

  Because the ``b`` field declaration adds no type, the index that
  |fts| builds for automated embedding doesn't record ``a.b``. As a
  result, an ``exists`` query on ``a.b`` might not match a document
  such as ``{ "a": { "b": "x" } }``. Without the ``autoEmbed`` type
  field, the same query matches the document.

  To make ``exists`` queries match, declare a type for the field. For
  example, replace ``"b": []`` with ``"b": { "type": "string" }``.

- You can't index ``autoEmbed`` type fields and ``vector``
  type fields in the same :ref:`vectorSearch <avs-types-vector-search>`
  type index definition for {+avs+} :pipeline:`$vectorSearch` queries. 
  
  You can index ``autoEmbed`` type fields and :ref:`vector
  <bson-data-types-vector>` type fields in the same |fts| index
  definition. For example, the following ``fields`` mapping
  indexes the ``plot_embedding_voyage_4_large`` field as the ``vector``
  type and the ``plot`` field as the ``autoEmbed`` type:

  .. code-block:: json

     {
       "plot_embedding_voyage_4_large": {
         "type": "vector",
         "numDimensions": 1024,
         "similarity": "cosine"
       },
       "plot": {
         "type": "autoEmbed",
         "model": "voyage-4",
         "modality": "text"
       }
     }