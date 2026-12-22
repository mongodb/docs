This tutorial creates the minimum number of administrative
users on the ``admin`` database *only*. For user authentication, the
tutorial uses the :ref:`authentication-scram` authentication
mechanism. 

MongoDB supports the following authentication mechanisms for
production environments, and strongly recommends using X.509 or OIDC
for database access if possible.

- :ref:`authentication-scram`
- :ref:`X.509 certificates <security-auth-x509>`
- :ref:`workforce` (MongoDB Enterprise only)
- :ref:`workload` (MongoDB Enterprise only)
- :ref:`security-ldap` (MongoDB Enterprise only)
- :ref:`security-kerberos` (MongoDB Enterprise only)

For details on creating users for a specific authentication mechanism,
refer to that mechanism's page. See 
:ref:`security-checklist-role-based-access-control` for user creation
and management best practices.
