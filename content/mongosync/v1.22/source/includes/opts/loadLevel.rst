.. reference/configuration.txt
.. reference/mongosync.txt

*Default*: ``3``

Sets the cluster workload level for migrating data between the source and
destination clusters:

- ``4``, the highest setting, maximizes cluster workload and migrates data
  the fastest.
- ``1``, the lowest setting, minimizes cluster workload and migrates data
  the slowest.
