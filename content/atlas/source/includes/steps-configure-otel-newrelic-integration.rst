To configure an {+service+} integration with New Relic through OTel:

.. procedure::
   :style: normal
      
   .. include:: /includes/nav/steps-project-integrations.rst
      
   .. step:: Configure your New Relic provider.

      a. Click :guilabel:`Configure` for the :guilabel:`OpenTelemetry
         Metrics` integration card.
      
      #. From the :guilabel:`Provider` dropdown menu, select
         :guilabel:`New Relic`.
      
      #. Provide your New Relic :guilabel:`API Key`.

      #. From the :guilabel:`Aggregation Temporality` dropdown menu,
	 select the appropriate `temporality
	 <https://opentelemetry.io/docs/specs/otel/metrics/data-model/#temporality>`__.
	       
      #. Under :guilabel:`Select Metrics to Send`, select the
         categories of metrics to send. To view the metrics in each
         category, see :ref:`otel-metrics`.
      
      #. Click :guilabel:`Save`.
