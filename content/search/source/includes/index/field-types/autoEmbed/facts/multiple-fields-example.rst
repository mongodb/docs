This index definition disables dynamic mappings and indexes the
following fields:

- ``_id`` field as the ``objectId`` type
- ``genres`` field as the ``token`` type
- ``title`` field as the field for Automated Embedding. The
  configuration includes the embedding ``model`` to use
  (``voyage-4-large``) and the ``quantization`` type to use
  (``scalar``).
- ``plot`` field as the field for Automated Embedding. The
  configuration includes the embedding ``model`` to use
  (``voyage-4``) and the ``quantization`` type to use (``scalar``).