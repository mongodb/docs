
If you configure a filter on a source cluster that has multiple
databases, ``mongosync`` only migrates the databases specified in
the filter definition. ``mongosync`` will not migrate the other
existing databases.
       
If you want to modify the filter to add a newly created database,
you have to :ref:`restart the filtered migration <c2c-change-filter>`
from the beginning.

For more details, see :ref:`c2c-filtered-sync`.

For current limitations, see :ref:`c2c-filtering-limitations`.

