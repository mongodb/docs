To configure an {+service+} integration with a custom OTLP endpoint:

.. procedure::
   :style: normal
      
   .. include:: /includes/nav/steps-project-integrations.rst
      
   .. step:: Configure your custom OTel provider.

      a. Click :guilabel:`Configure` for the :guilabel:`OpenTelemetry
         Metrics` integration card.

      #. From the :guilabel:`Provider` dropdown menu, select
         :guilabel:`Custom`.

      #. Provide your :guilabel:`OTLP Endpoint`.

      #. Under :guilabel:`Authentication`, select an authentication
         method:

         - :guilabel:`Header` to authenticate with static HTTP
           headers, such as an API key or bearer token.

         - :guilabel:`OAuth` to authenticate with OAuth 2.0 client
           credentials. To learn more, see :ref:`otel-authentication`.

      #. Provide your authentication details.

         - If you selected :guilabel:`Header`, provide your
           :guilabel:`OTLP Headers` as a series of key-value pairs.
           For each additional header after the first, click
           :guilabel:`+ Add Header` to display new input fields.

         - If you selected :guilabel:`OAuth`:

           i. Provide your :guilabel:`Token Endpoint`.

           #. Provide your :guilabel:`Client ID`.

           #. (Optional) Under :guilabel:`Scope`, provide up to 20
              scopes to request on the token, separated by spaces.

           #. (Optional) Under :guilabel:`Token Request Params`,
              provide up to 10 additional parameters to include in the
              token request, such as ``audience`` or ``resource``. For
              each additional parameter after the first, click
              :guilabel:`Add Parameter`.

           #. Under :guilabel:`Select client authentication method`,
              select :guilabel:`Client Secret` or :guilabel:`Private
              Key JWT`.

           #. If you selected :guilabel:`Client Secret`, provide your
              :guilabel:`Client Secret`.

      #. From the :guilabel:`Aggregation Temporality` dropdown menu,
         select the appropriate `temporality
         <https://opentelemetry.io/docs/specs/otel/metrics/data-model/#temporality>`__
         for your OTLP endpoint.

      #. Under :guilabel:`Select Metrics to Send`, select the
         categories of metrics to send. To view the metrics in each
         category, see :ref:`otel-metrics`.

      #. Click :guilabel:`Save`.

         If you selected :guilabel:`Private Key JWT`, {+service+}
         generates a :guilabel:`JWKS URL` for the integration. Copy
         the URL and register it with your identity provider, then
         return to the integration and click :guilabel:`Test
         Integration`.

      #. (Optional) Click :guilabel:`Test Integration` to validate
         that the integration is operational.
