.. setting:: spec.security.managedCertificate.subjects

   *Type*: object

   Overrides the X.509 subjects that the |k8s-op-short| computes for the
   certificates. The defaults are described in
   :ref:`operator-managed-certificates`.

   This field is immutable. A certificate carries one subject, and the
   |k8s-op-short| replaces the certificates one pod at a time, so a
   change would leave members carrying the old subject and members
   carrying the new one in the same deployment, and they would stop
   recognizing each other.

   Each subject accepts the following attributes. Any attribute you
   leave out keeps its computed value.

   - ``commonName``: string
   - ``organizations``: array of strings
   - ``organizationalUnits``: array of strings
   - ``countries``: array of strings
   - ``localities``: array of strings
   - ``provinces``: array of strings
