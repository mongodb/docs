.. procedure::
   :style: normal

   .. step:: Copy the data in the {+az-bs+} container using the ``azcopy`` CLI and extract the data.

      .. code-block:: shell

	 azcopy copy "https://<storageAccountName>.blob.core.windows.net/<containerName>/<prefix>/*" "<downloadFolder>" --recursive
	 
      where: 

      .. list-table:: 
	 :widths: 30 70 

         * - ``<storageAccountName>``
	   - Name of the |azure| account to which the blob storage
	     container belongs.
		  
	 * - ``<containerName>`` 
	   - Name of the |azure| blob storage container.

	 * - ``<prefix>``
	   - Path to archived data in the bucket.

	 * - ``<downloadFolder>``
	   - Path to the local folder where you want to copy the archived 
	     data.

      .. example:: 

	 .. code-block:: shell 
	    :copyable: false

	    azcopy copy	"https://mystorageaccount.blob.core.windows.net/mycontainer/myTextFile.txt" mybucket --recursive
	    
   .. step:: Copy and store the following script in a file named ``massimport.sh``.

      .. include:: /includes/backup/import-archive-massimport-script.rst

   .. step:: Run the ``massimport.sh`` utility to import the archived data into the {+service+} cluster.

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
