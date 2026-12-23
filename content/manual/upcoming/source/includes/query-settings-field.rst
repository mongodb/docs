.. versionadded:: 9.1

The :dbcommand:`query settings <setQuerySettings>` that apply to the
operation. For example, ``{ queryFramework: "classic" }``. For a
``getMore`` operation, the field contains the query settings of the
command that created the cursor.

The field is present only when the operation has query settings.
