.. setting:: spec.security.managedCertificate.subjects.agent

   *Type*: object

   The subject of the automation agent's certificate. The
   |k8s-op-short| registers the agent's MongoDB user with this subject.

   It must differ from
   :setting:`spec.security.managedCertificate.subjects.membership` in
   the organization or the organizational unit. Otherwise MongoDB
   treats the agent as a cluster member, and the |k8s-op-short| reports
   an error.
