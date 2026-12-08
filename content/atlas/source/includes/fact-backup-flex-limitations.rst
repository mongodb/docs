- Custom policies are not supported for {+Flex-cluster+}
  snapshots. |service| always takes a single daily snapshot at the same
  time, starting 24 hours after the cluster was created.

  If you require finer-grained backups, consider scaling up to an
  ``M10`` or larger cluster tier.

- On-demand snapshots are not supported for {+Flex-clusters+}.

- You can't restore {+Flex-cluster+} snapshots to a sharded cluster.
  You can only restore {+Flex-cluster+} snapshots to replica sets.

- If you delete a {+Flex-cluster+}, |service| deletes all existing snapshots,
  including copies in other regions. To keep old versions of your data,
  :ref:`download a snapshot <restore-from-local-file>` or export your data
  before you delete the {+cluster+}.
