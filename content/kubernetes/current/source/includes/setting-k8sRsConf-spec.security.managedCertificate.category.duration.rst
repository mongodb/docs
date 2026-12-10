.. setting:: spec.security.managedCertificate.<category>.duration

   *Type*: string

   *Default*: ``2160h`` (90 days)

   How long the certificates of this category are valid. This doesn't
   apply to the root |certauth| that the |k8s-op-short| creates. Use a
   duration string, for example ``8760h`` for one year. cert-manager
   applies the value, so its limits apply too.
