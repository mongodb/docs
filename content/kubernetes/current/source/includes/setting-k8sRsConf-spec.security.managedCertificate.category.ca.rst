.. setting:: spec.security.managedCertificate.<category>.ca

   *Type*: object

   The |certauth| certificate that verifies this category's certificates,
   for an issuer that doesn't write ``ca.crt`` into the certificate
   secrets it issues, such as a public |acme| issuer. You can set ``ca``
   only together with
   :setting:`spec.security.managedCertificate.<category>.issuerRef`.

   The object has the following required fields:

   - ``kind``: ``ConfigMap`` or ``Secret``.
   - ``name``: Name of the ConfigMap or secret that holds the |certauth|
     certificate.
   - ``key``: Key in the ConfigMap or secret that holds the |pem|-encoded
     |certauth| certificate, for example ``ca.crt``.
