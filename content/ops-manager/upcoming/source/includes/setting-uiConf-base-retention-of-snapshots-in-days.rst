.. setting:: Base Retention of Snapshots (in Days)

   *Type*: integer

   *Default*: 2

   
   Specifies how many days an interval snapshot is stored. The accepted
   values vary depending upon the value of :setting:`Snapshot Interval (Hours)`:
   
   .. list-table::
      :widths: 40 60
   
      * - :setting:`Snapshot Interval (Hours)`
        - Accepted Values
      * - < ``24``
        - Any integer from **2** through **5**.
      * - = ``24``
        - Any integer from **2** through **360**.
   
   Corresponds to :setting:`brs.snapshotSchedule.retention.base`.
   

