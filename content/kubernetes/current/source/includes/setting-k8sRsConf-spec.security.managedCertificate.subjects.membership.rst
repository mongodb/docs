.. setting:: spec.security.managedCertificate.subjects.membership

   *Type*: object

   The subject of the member certificate and of the internal cluster
   certificate.
   The two certificates share this subject because MongoDB recognizes
   cluster members by comparing the organization and organizational
   unit attributes of their certificates.
