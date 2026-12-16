Create a ``/etc/yum.repos.d/mongodb-org-{+version+}.repo`` file
so that you can install MongoDB directly using ``yum``:

.. tabs::

   .. tab:: 10
      :tabid: rhel10

      .. include:: /includes/deploy/code/community-rhel10-conf


   .. tab:: 9
      :tabid: rhel9

      .. include:: /includes/deploy/code/community-rhel9-conf


   .. tab:: 8
      :tabid: rhel8

      .. include:: /includes/deploy/code/community-rhel8-conf

Use the repository information for your version of Red Hat Enterprise
Linux or for the version of RHEL that corresponds to your distribution
release. For example, use the RHEL 10 information for Rocky Linux 10.

.. note::

   Alternatively, you can download the ``.rpm`` files directly
   from the `MongoDB repository <https://repo.mongodb.org/yum/redhat/>`_.
   Downloads are organized by Red Hat version (e.g. ``9``),
   then MongoDB :ref:`release version <release-version-numbers>`
   (e.g. ``{+version+}``), then architecture (e.g. ``x86_64``).


