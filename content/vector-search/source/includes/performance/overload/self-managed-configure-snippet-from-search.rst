.. This file is snippet output generated from content/search/source/includes/performance/overload/self-managed-configure.rst.
   Do not modify this file. Edit the source file instead.

Configure query admission control with the
``advancedConfigs.searchQueryAdmissionControl`` settings in the
``mongot`` configuration file:

- ``threadPoolSizeMultiplier`` sets the maximum number of query
  execution threads.
- ``queueCapacityMultiplier`` sets the capacity of the query
  queue.
- ``virtualQueueCapacity`` controls whether ``mongot`` enforces
  the queue capacity.
- ``shouldRetryViaLoadBalancer`` controls whether a rejection
  signals a supported load balancer to retry the request against
  another ``mongot`` host.

Changes to these settings take effect only after you restart
``mongot``. To learn more, see :ref:`mongot-config-settings`.

Enterprise Advanced has full support for load-shedding retries.
Community Edition does not ship with a load balancer, so a
Community Edition deployment does not retry a rejected query
unless you place a supported load balancer, such as Envoy, in
front of ``mongot``.

