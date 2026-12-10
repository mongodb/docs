.. setting:: spec.security.managedCertificate.client

   *Type*: object

   Configures how the client certificates are signed and trusted. A
   client certificate is what a member presents when it connects to
   another member, and what the automation agent presents when it
   connects to a member.

   If you omit this block, or omit its
   :setting:`issuerRef <spec.security.managedCertificate.<category>.issuerRef>`,
   the |k8s-op-short| creates a self-signed root |certauth| and signs the
   client certificates with it. If you set ``issuerRef``, the issuer must
   be able to issue certificates for client authentication.

   The |k8s-op-short| signs client certificates with this block's signer
   only when :setting:`spec.security.authentication.internalCluster` is
   ``X509`` or the automation agent authenticates with X.509. Otherwise,
   MongoDB validates client certificates against the server |certauth|
   instead. The |k8s-op-short| does not use this block and reports a
   warning on the resource's status saying it is set but not used; the
   resource does not fail.
