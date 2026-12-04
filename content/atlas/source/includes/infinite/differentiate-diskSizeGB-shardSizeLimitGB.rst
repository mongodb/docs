.. note:: 
 
   ``diskSizeGB`` and ``shardSizeLimitGB`` are separate fields in the 
   {+atlas-admin-api+}. Set only the field that matches the cluster's
   database edition:

   - On an {+atlas-core-cluster+}, ``diskSizeGB`` sets the size of the
     disk attached to each :term:`data-bearing node`. Each disk stores
     application data, so the disk size determines the cluster's storage
     capacity. To learn more, see :ref:`create-cluster-storage`.

   - On an {+atlas-infinite-cluster+}, ``shardSizeLimitGB`` sets the
     :ref:`max storage limit <atlas-infinite-max-storage-limit>`.
     Storage grows with your data up to that limit, independently of
     compute. Each :term:`compute node` has an attached disk, but the
     disk stores only :ref:`query spillover <query-spill>`, not
     application data. Disk size is therefore independent of storage
     capacity. To learn more, see :ref:`atlas-infinite-storage`.
   
   The {+atlas-admin-api+} returns only the field that is relevant to
   the cluster's database edition. For the full API specification, see
   :oas-bump-atlas-op:`Create One Cluster <creategroupcluster>`.