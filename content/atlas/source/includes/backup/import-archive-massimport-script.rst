.. literalinclude:: /includes/backup/massimport.sh
   :language: sh
   :category: usage example

Here:

- |mongorestore| runs first and creates each collection, including
  time series collections, with its options and indexes from the
  exported ``metadata.json`` files.
- ``--mode=upsert`` enables |mongoimport| to handle duplicate
  documents from an archive for standard collections.
- ``--mode=insert`` imports time series collections, which don't
  support upserts. The script uses this mode for each collection whose
  ``metadata.json`` file has a ``type`` of ``timeseries``.
- ``--uri`` specifies the connection string for the |service| cluster.

.. note::

   If your archive contains time series collections, consider the
   following:

   - |mongoimport| doesn't remove duplicate documents when it imports
     a time series collection.
   - If a time series collection with the same name already exists on
     the destination cluster, |mongorestore| fails. The script then
     stops before it imports any data.
