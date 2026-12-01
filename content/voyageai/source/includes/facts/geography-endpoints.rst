.. list-table::
   :widths: 40 60
   :header-rows: 1

   * - Endpoint
     - Scope

   * - ``ai.mongodb.com``
     - Unscoped. |service| can serve the request from any cloud
       provider in any Geography.

   * - ``eu.ai.mongodb.com``
     - Europe Geography

   * - ``us.ai.mongodb.com``
     - United States Geography

   * - ``aws.ai.mongodb.com``
     - AWS cloud provider, in Public Preview. |service| routes
       the request to AWS infrastructure in a supported
       Geography for that cloud provider. The Geographies
       supported for each cloud provider might change in the
       future.

Scoped endpoints follow the pattern ``<scope>.ai.mongodb.com``,
where ``<scope>`` is the ``geography`` or ``cloud`` value of the
{+model-api-key+} that you send with the request.
