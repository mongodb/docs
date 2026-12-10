You can recover a deleted snapshot only when it meets all of the
following conditions:

- The snapshot completed successfully and was not aborted or
  invalidated.
- The snapshot's data has not yet been removed from the snapshot
  store.
- The snapshot store configuration still exists, and no groom is
  running or pending on that store. If a groom is running or pending,
  retry the recovery after the groom completes.
- The backup job still has a snapshot schedule.

For :term:`sharded clusters <sharded cluster>`, |mms| recovers the
cluster snapshot as a whole. Every member snapshot must meet the
preceding conditions. You cannot recover a member snapshot of a
complete cluster snapshot on its own.

You cannot use a deleted snapshot for a restore until you recover it.
