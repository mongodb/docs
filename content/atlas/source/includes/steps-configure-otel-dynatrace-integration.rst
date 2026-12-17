To configure an {+service+} integration with Dynatrace through OTel:

.. procedure::
   :style: normal
      
   .. include:: /includes/nav/steps-project-integrations.rst
      
   .. step:: Configure your Dynatrace provider.

      a. Click :guilabel:`Configure` for the :guilabel:`OpenTelemetry
         Metrics` integration card.
      
      #. From the :guilabel:`Provider` dropdown menu, select
         :guilabel:`Dynatrace`.
      
      #. Provide your Dynatrace :guilabel:`Environment ID`.

      #. Provide your Dynatrace :guilabel:`API Token`.
	       
      #. Under :guilabel:`Select Metrics to Send`, select the
         categories of metrics to send. To view the metrics in each
         category, see :ref:`otel-metrics`.
      
      #. Click :guilabel:`Save`.
