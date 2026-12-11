You can specify a projection in two ways for
:method:`~db.collection.find()` and :method:`~db.collection.findOne()`:

- Pass the projection document as the ``projection`` parameter, the
  second argument to the method.
- Set the ``projection`` field inside the ``options`` document, the
  third argument to the method.

The ``options`` document itself is not the projection. To project
fields this way, set the ``projection`` field within that document.

If you specify a projection in both places, the ``projection``
parameter takes precedence. To use ``options.projection``, set the
``projection`` parameter to ``null`` or ``undefined``.
