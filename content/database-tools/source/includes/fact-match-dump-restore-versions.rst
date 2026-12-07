When using :binary:`~bin.mongorestore` to load data files created by
:binary:`~bin.mongodump`, the MongoDB versions of your source and 
destination deployments must be either:

- The same major version.
- The same feature compatibility version. 

For example, if your dump was created from a MongoDB deployment running
version ``4.4``, the MongoDB deployment you restore to must also run 
version ``4.4`` or have its FCV set to ``4.4``.

To change your feature compatibility version, see 
:dbcommand:`setFeatureCompatibilityVersion`.

.. note::

   You can restore the BSON files generated from ``mongodump`` into
   MongoDB deployments running the same or newer version as the source
   deployment. However, restoring files into a newer version deployment
   is not the recommended way to upgrade your deployment. To learn how to
   upgrade your deployment, see the :manual:`upgrade documentation
   </release-notes/{+server-version+}-upgrade>`.

   This guarantee does not apply to metadata, archive, or oplog replay
   files. If you try to restore these files using different
   source and destination deployment versions, the ``mongorestore``
   process could result in failure, silent failure, or corrupted
   metadata.

Other than individual BSON file restores, MongoDB does not support
cross-version dump and restore. If you restore a full dump and the major and
minor versions of your deployments differ, the restored data may be corrupted.

In addition, ensure that you are using the same version of
``mongorestore`` to load the data files as the version of ``mongodump``
that you used to create them. In practice, using a different version of
``mongorestore`` often works, but if the dump format changes between
versions, the restore can fail or restore data incorrectly. For example,
if you use ``mongodump`` version ``{+release+}`` to create the dump, use
``mongorestore`` version ``{+release+}`` to restore it.
