.. setting:: spec.security.managedCertificate

   *Type*: object

   Makes the |k8s-op-short| create, through cert-manager, every |tls|
   certificate your deployment needs and renew them before they expire.
   You don't create any certificate secrets yourself. To learn how the
   feature works, see :ref:`operator-managed-certificates`.

   Setting this field enables |tls| on its own, so you don't need to also
   set ``spec.security.tls.enabled``. To use the defaults, set it to an
   empty object:

   .. code-block:: yaml

      spec:
        security:
          managedCertificate: {}

   With the defaults, the |k8s-op-short| creates a self-signed root
   |certauth| for each certificate category and signs that category's
   certificates with it. To sign a category with your own cert-manager
   issuer, set :setting:`spec.security.managedCertificate.server` or
   :setting:`spec.security.managedCertificate.client`.

   You can't use this field together with
   :setting:`spec.security.certsSecretPrefix` or
   :setting:`spec.security.tls.ca`. With operator-managed certificates,
   the |k8s-op-short| names the certificate secrets and builds the
   |certauth| trust bundles itself.

   .. important::

      cert-manager must be installed in the cluster, and the
      |k8s-op-short| must be allowed to use it, before you set this
      field. To learn how to meet these prerequisites, see
      :ref:`operator-managed-certificates`.
