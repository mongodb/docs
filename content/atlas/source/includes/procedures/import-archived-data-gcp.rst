.. procedure::
   :style: normal

   .. step:: Copy the data in the {+gcs+} bucket using the ``gcloud`` CLI and extract the data.

      .. code-block:: shell

	 gsutil -m cp -r "gs://<bucketName>/<prefix> <downloadFolder>" --recursive
	 gunzip -r <downloadFolder>
	 
      where: 

      .. list-table:: 
	 :widths: 30 70 

	 * - ``<bucketName>`` 
	   - Name of the {+gcp+} bucket.

	 * - ``<prefix>``
	   - Path to archived data in the bucket. The path has the 
	     following format:

	     .. code-block:: shell 
		:copyable: false 

		/exported_snapshots/<orgId>/<projectId>/<clusterName>/<initiationDateOfSnapshot>/<timestamp>/

	 * - ``<downloadFolder>``
	   - Path to the local folder where you want to copy the archived 
	     data.

      .. example:: 

	 .. code-block:: shell 
	    :copyable: false

	    gsutil -m cp -r
	    gs://export-test-bucket/exported_snapshots/1ab2cdef3a5e5a6c3bd12de4/12ab3456c7d89d786feba4e7/myCluster/2021-04-24T0013/1619224539
	    mybucket --recursive
	    gunzip -r mybucket

	    
   .. step:: Copy and store the following script in a file named ``massimport.sh``.

      .. include:: /includes/backup/import-archive-massimport-script.rst

   .. step:: Run the ``massimport.sh`` utility to import the archived
      data into the {+service+} cluster.

      .. code-block:: shell 

	 bash massimport.sh <downloadFolder> "mongodb+srv://<connectionString>"

      where: 

      .. list-table:: 
	 :widths: 30 70 

	 * - ``<downloadFolder>``
	   - Path to the local folder where you copied the archived data.

	 * - ``<connectionString>``
	   - Connection string for the |service| cluster.

      .. example:: 

	 .. code-block:: shell 
	    :copyable: false

	    bash massimport.sh mybucket "mongodb+srv://<myConnString>"
