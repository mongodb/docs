.. setting:: spec.security.managedCertificate.<category>.issuerRef

   *Type*: object

   The cert-manager ``Issuer`` or ``ClusterIssuer`` that signs the
   certificates of this category. ``<category>`` is ``server`` or
   ``client``.

   If you omit it, the |k8s-op-short| creates a self-signed root
   |certauth| for the category and signs the category's certificates with
   it. You can set ``issuerRef`` for one category and omit it for the
   other.

   The |k8s-op-short| reads the issuer's |certauth| certificate from the
   ``ca.crt`` key of each certificate secret that the issuer writes. If
   your issuer doesn't write ``ca.crt``, provide the |certauth|
   certificate in
   :setting:`spec.security.managedCertificate.<category>.ca`.
