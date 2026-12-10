.. setting:: spec.security.managedCertificate.<category>.renewBefore

   *Type*: string

   *Default*: one third of
   :setting:`spec.security.managedCertificate.<category>.duration`

   How long before a certificate of this category expires cert-manager
   renews it. Use a duration string, for example ``720h`` for 30 days.
   When a certificate is renewed, the affected pods restart to pick it
   up.
