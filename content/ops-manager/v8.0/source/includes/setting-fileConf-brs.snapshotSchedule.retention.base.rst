.. setting:: brs.snapshotSchedule.retention.base

   *Type*: integer

   *Default*: 2

   
   Specifies how many days an interval snapshot is stored. The accepted
   values vary depending upon the value of :setting:`brs.snapshotSchedule.interval`:
   
   .. list-table::
      :widths: 40 60
   
      * - :setting:`brs.snapshotSchedule.interval`
        - Accepted Values
      * - < ``24``
        - Any integer from ``2`` through ``5``.
      * - = ``24``
        - Any integer from ``2`` through ``360``.
   
   Corresponds to ``.Base Retention of Snapshots``
   

