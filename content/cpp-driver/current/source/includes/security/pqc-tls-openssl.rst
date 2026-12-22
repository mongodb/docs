|opening-sentence| The X25519MLKEM768 group requires OpenSSL 3.5 or
later. To display your OpenSSL version, run the following shell
command:

.. io-code-block::
   :copyable: true

   .. input:: /includes/security/PqcCheckOpensslVersion.sh
      :language: sh
      :category: usage example

   .. output::
      :language: console
      :visible: false

      OpenSSL 4.1.1 1 Dec 2026

If your system uses an earlier version of OpenSSL, upgrade it by
using your package manager or by following the `OpenSSL installation
instructions <https://github.com/openssl/openssl/blob/master/INSTALL.md>`__.
