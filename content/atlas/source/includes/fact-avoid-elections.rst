The live migration process makes a best attempt to continue a migration
during temporary network interruptions and elections on the source or
destination {+clusters+}. However, these events might cause the live migration
process to fail. If the live migration process can't recover automatically,
restart it from the beginning.

Maintenance events may interrupt ongoing migrations. To avoid
these interruptions, defer project maintenance on the source and
destination {+clusters+} for the duration of the migration.

To learn how to set a maintenance window, see
:ref:`configure-maintenance-window-settings`. To defer already
scheduled maintenance, see :ref:`Defer Maintenance
<cluster-maintenance-defer-maintenance>`.
