.. setting:: spec.security.managedCertificate.<category>.additionalTrustedCAs

   *Type*: array of objects

   Extra |certauth| certificates to add to this category's trust bundle.
   The |k8s-op-short| doesn't sign any certificate with them. Use them to
   trust certificates signed by another |certauth|, for example during a
   |certauth| rotation, or for application client certificates that your
   own |certauth| signs.

   Each entry has the following required fields:

   - ``kind``: ``ConfigMap`` or ``Secret``.
   - ``name``: Name of the ConfigMap or secret that holds the |certauth|
     certificate.
   - ``key``: Key in the ConfigMap or secret that holds the |pem|-encoded
     |certauth| certificate. For a cert-manager ``CA`` issuer's backing
     secret, this is ``tls.crt``.
