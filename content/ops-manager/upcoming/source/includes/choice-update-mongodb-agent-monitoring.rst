Select your operating system and architecture to update to the
{+mdbagent+}.

.. composable-tutorial::
   :options: operating-system-om, arch-ubuntu, arch-rhel, rhel-version, package-rhel, package-rhel-ppc, package-rhel-suse16, package-rhel-v10
   :defaults: ubuntu, intel, None, None, rpm, None, rpm, rpm

   .. selected-content::
      :selections: windows, None, None, None, None, None, None, None

      Use this procedure to update to the {+mdbagent+} on x86_64
      architecture running Microsoft Windows:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-on-windows.rst

   .. selected-content::
      :selections: ubuntu, intel, None, None, None, None, None, None

      On x86_64 architecture running Debian 11, Ubuntu 22.04,
      or Ubuntu 24.04:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-amd64.ubuntu1604-deb.rst

   .. selected-content::
      :selections: ubuntu, intel, None, None, rpm, None, rpm, rpm

      On x86_64 architecture running Debian 11, Ubuntu 22.04,
      or Ubuntu 24.04:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-amd64.ubuntu1604-deb.rst

   .. selected-content::
      :selections: rhel, None, intel, v6, None, None, None, None

      Running RHEL 6.x using an ``rpm`` package:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-x86-64-rpm.rst

   .. selected-content::
      :selections: rhel, None, intel, v7, rpm, None, None, None

      For RHEL (7.x, 8.x, or 9.x), SUSE12, SUSE15, or
      Amazon Linux 2, using an ``rpm`` package:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-x86-64.rhel7-rpm.rst

   .. selected-content::
      :selections: rhel, None, intel, v7, tar, None, None, None

      For RHEL (7.x, 8.x, or 9.x), SUSE12, SUSE15, or
      Amazon Linux 2, using a ``tar`` archive:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-rhel7-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, intel, v10, None, None, None, rpm

      For RHEL (10.x), using an ``rpm`` package:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-x86-64.rhel10-rpm.rst

   .. selected-content::
      :selections: rhel, None, intel, v10, None, None, None, tar

      For RHEL (10.x), using a ``tar`` archive:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-rhel10-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, intel, suse16, None, None, rpm, None

      For SUSE 16, using an ``rpm`` package:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-x86-64.suse16-rpm.rst

   .. selected-content::
      :selections: rhel, None, intel, suse16, None, None, tar, None

      For SUSE 16, using a ``tar`` archive:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-suse16-x86-64-tar.rst

   .. selected-content::
      :selections: rhel, None, powerpc, None, None, rpm, None, None

      On RHEL (8.x, 9.x, or 10.x) on PowerPC architecture
      (managing MongoDB 3.4 or later deployments):

      Using an ``rpm`` package:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-ppc641e.rhel7-rpm.rst

   .. selected-content::
      :selections: rhel, None, powerpc, None, None, tar, None, None

      On RHEL (8.x, 9.x, or 10.x) on PowerPC architecture
      (managing MongoDB 3.4 or later deployments):

      Using a ``tar`` archive:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-rhel7-ppc64le-tar.rst

   .. selected-content::
      :selections: rhel, None, ibm, None, None, None, None, None

      On zSeries architecture (managing MongoDB 6.0 or later
      deployments), use RHEL (8.x, 9.x, or 10.x):

      Running RHEL (8.x, 9.x, or 10.x) using the ``rpm``
      package manager:

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-s390x.rhel7-rpm.rst

   .. selected-content::
      :selections: linux, None, None, None, None, None, None, None

      Use this procedure to update to the {+mdbagent+} on
      Linux systems that do not use ``deb`` or ``rpm`` packages.

      .. include:: /includes/steps/update-monitoring-to-mongodb-agent-linux-x86-64-tar.rst
