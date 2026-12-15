You can select either :guilabel:`JSON` or :guilabel:`CSV`.
If you select :guilabel:`JSON`, you can expand the
:guilabel:`Advanced JSON Format` dropdown and select from
the following extended JSON formats:

.. include:: /includes/extended-json-table.rst

If you select :guilabel:`CSV`, you can expand the
:guilabel:`Advanced CSV Format` dropdown and toggle the
:guilabel:`Escape formulae in data` option. This option
adds a leading single quote (``'``) to any string value
that begins with ``=``, ``+``, ``-``, or ``@``. Escaping
these characters keeps the values as literal text. The
{+data-explorer+} selects this option by default. MongoDB
recommends that you keep it selected for datasets that
contain user-provided data.
