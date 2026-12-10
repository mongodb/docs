.. setting:: spec.security.managedCertificate.server

   *Type*: object

   Configures how the server certificates are signed and trusted. A
   server certificate is what a deployment member presents when another
   member, the automation agent, or an application connects to it.

   If you omit this block, or omit its
   :setting:`issuerRef <spec.security.managedCertificate.<category>.issuerRef>`,
   the |k8s-op-short| creates a self-signed root |certauth| and signs the
   server certificates with it.
