With the default ``auto`` metrics forwarder mode, the
``MongoDBSearch`` resource reports ``Unsupported`` in the
``METRICSFORWARDER`` column in the following cases:

- Your ``MongoDB`` resource uses |cloud|.
- Your ``MongoDB`` resource uses |onprem| earlier than 8.0.25.
- The |k8s-op-short| can't determine the |onprem| version.

This status doesn't affect the resource phase or search
functionality. To skip the metrics forwarder, set
:ref:`spec.observability.metricsForwarder.mode
<mdbsearch-spec-metricsForwarder-mode>` to ``disabled``.
