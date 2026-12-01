To sort the parent documents by an embedded document field, you must do the
following:

- Index the parents of the embedded document child field as the
  :ref:`document <bson-data-types-document>` type. 
- Index the child field with string values within the embedded document 
  as the :ref:`token <bson-data-types-token>` type. For child fields
  with number and date values, enable :ref:`dynamic mapping
  <static-dynamic-mappings>` to index those fields automatically. 

For an example of sorting on parent documents on a nested field of all
embedded documents, see :ref:`All Nested Documents Sort Example
<fts-sort-embedded-parent-eg>`.