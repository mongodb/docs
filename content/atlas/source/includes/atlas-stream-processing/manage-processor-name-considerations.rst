Many stream processor commands require you to specify the name of the
relevant stream processor in the method invocation. The syntax
described in the following sections assumes strictly alphanumeric
names. If your stream processor's name includes non-alphanumeric
characters such as hyphens (``-``) or full stops (``.``), you must
enclose the name in square brackets (``[]``) and double quotes
(``""``) in the method invocation, as in
``sp["special-name-stream"].stats()``.
